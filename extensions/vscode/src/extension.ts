import * as vscode from 'vscode';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { createPathExclusionMatcher, scanWorkspace, shouldIncludePath } from './scanner.ts';
import { ScanCoordinator } from './coordinator.ts';
import type { ScanStatus } from './coordinator.ts';
import { runAnalysis } from './analysis.ts';
import { registerWorkspaceMapsSidebar } from './sidebar.ts';
import { analyzeBusinessModules, EnhancementError } from '../vendor/project-map/enhance.js';
import { exportSnapshot, parseClientMessage, resolveSourceRequest, sanitizeViewState } from './protocol.ts';
import type { ClientMessage, GraphProject, HostMessage, RootDescriptor, ViewState, WorkspaceReader } from './types.ts';

const VIEW_TYPE = 'projectMap.map';
const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const reader: WorkspaceReader<vscode.Uri> = {
  join: (uri, name) => vscode.Uri.joinPath(uri, name),
  readDirectory: uri => vscode.workspace.fs.readDirectory(uri),
  stat: uri => vscode.workspace.fs.stat(uri),
  readFile: uri => vscode.workspace.fs.readFile(uri),
};

class WorkspaceMap implements vscode.Disposable {
  private context: vscode.ExtensionContext;
  private panel?: vscode.WebviewPanel;
  private ready = false;
  private root?: vscode.WorkspaceFolder;
  private project?: GraphProject;
  private index = new Map<string, vscode.Uri>();
  private generation = 0;
  private status: ScanStatus = { state: 'idle', message: '', hasSnapshot: false };
  private coordinator: ScanCoordinator<vscode.Uri>;
  private pending?: Promise<void>;
  private watchDisposables: vscode.Disposable[] = [];
  private panelDisposables: vscode.Disposable[] = [];
  private refreshTimer?: ReturnType<typeof setTimeout>;
  private refreshScheduled = false;
  private saveTimer?: ReturnType<typeof setTimeout>;
  private views = new Map<string, ViewState>();
  private disposed = false;
  private enhancement?: { requestId: string; generation: number; rootId: string; controller: AbortController };
  constructor(context: vscode.ExtensionContext) {
    this.context = context;
    const saved = context.workspaceState.get<unknown>('projectMap.views');
    if (Array.isArray(saved)) for (const item of saved.slice(-20)) {
      if (!Array.isArray(item) || typeof item[0] !== 'string') continue;
      const state = sanitizeViewState(item[1]);
      if (state) this.views.set(item[0], state);
    }
    this.coordinator = new ScanCoordinator({
      scan: (signal, onProgress) => {
        const root = this.root;
        if (!root) throw new Error('Open a workspace folder to create a map.');
        return scanWorkspace(reader, root.uri, { signal, onProgress, exclude: this.exclusions() });
      },
      analyze: (files, signal, progress) => runAnalysis(files, this.root?.name ?? 'Workspace', signal, progress, join(context.extensionPath, 'dist', 'analyzer-worker.cjs')),
      onSnapshot: (project, result, generation) => {
        this.cancelEnhancement();
        this.project = project; this.index = result.index; this.generation = generation;
        this.sendSnapshot();
      },
      onStatus: status => { this.status = { ...status, hasSnapshot: !!this.project }; this.post({ v: 1, type: 'status', ...this.status }); },
      timeoutMs: 120000,
    });
    context.subscriptions.push(vscode.workspace.onDidChangeWorkspaceFolders(() => {
      if (this.disposed) return;
      if (this.root && !this.roots().some(root => root.uri.toString() === this.root!.uri.toString())) {
        if (this.panel) { void this.open().catch(error => this.report(error)); return; }
        this.root = undefined;
        void this.context.workspaceState.update('projectMap.root', undefined);
      }
      this.sendRoots();
    }));
    context.subscriptions.push(vscode.workspace.onDidChangeConfiguration(event => {
      if (!event.affectsConfiguration('projectMap') || !this.panel) return;
      this.watch(); this.sendRoots(); this.scheduleRefresh();
    }));
  }
  private roots() { return vscode.workspace.workspaceFolders ?? []; }
  private autoRefresh() { return vscode.workspace.getConfiguration('projectMap', this.root?.uri).get<boolean>('autoRefresh', true) === true; }
  private exclusions(): string[] {
    const setting = vscode.workspace.getConfiguration('projectMap', this.root?.uri).get<unknown>('exclude', []);
    return Array.isArray(setting) ? setting.filter((value): value is string => typeof value === 'string').slice(0, 200) : [];
  }
  private rootDescriptor(root: vscode.WorkspaceFolder): RootDescriptor { return { id: root.uri.toString(), label: root.name }; }
  private post(message: HostMessage) { if (this.ready && this.panel) void this.panel.webview.postMessage(message); }
  private sendRoots() {
    this.post({ v: 1, type: 'roots', roots: this.roots().map(root => this.rootDescriptor(root)), selectedRoot: this.root?.uri.toString(), locale: vscode.env.language, autoRefresh: this.autoRefresh() });
  }
  private sendSnapshot() {
    if (!this.project || !this.root) return;
    this.post({ v: 1, type: 'snapshot', generation: this.generation, project: this.project, root: this.rootDescriptor(this.root), autoRefresh: this.autoRefresh(), viewState: this.views.get(this.root.uri.toString()) });
  }
  private html(webview: vscode.Webview): string {
    const nonce = randomBytes(24).toString('base64');
    const script = webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, 'dist', 'webview.js'));
    const style = webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, 'dist', 'webview.css'));
    const policy = `default-src 'none'; script-src 'nonce-${nonce}'; style-src ${webview.cspSource} 'unsafe-inline'; img-src ${webview.cspSource} data:; font-src ${webview.cspSource}; connect-src 'none'; base-uri 'none'; form-action 'none'`;
    return `<!doctype html><html lang="${escape(vscode.env.language)}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${escape(policy)}"><link rel="stylesheet" href="${escape(style.toString())}"><title>Project Map</title></head><body><div id="app"></div><script type="module" nonce="${nonce}" src="${escape(script.toString())}"></script></body></html>`;
  }
  private attachPanel(panel: vscode.WebviewPanel) {
    this.panel = panel; this.ready = false;
    panel.webview.options = { enableScripts: true, localResourceRoots: [vscode.Uri.joinPath(this.context.extensionUri, 'dist')] };
    this.panelDisposables.push(panel.webview.onDidReceiveMessage(value => { void this.message(value).catch(error => this.report(error)); }));
    this.panelDisposables.push(panel.onDidDispose(() => this.closePanel()));
    this.panelDisposables.push(panel.onDidChangeViewState(event => { if (!event.webviewPanel.visible) { this.cancelEnhancement(); this.ready = false; } }));
    panel.webview.html = this.html(panel.webview);
  }
  private pickRoot(uri?: vscode.Uri): vscode.WorkspaceFolder | undefined {
    const roots = this.roots();
    if (uri) return vscode.workspace.getWorkspaceFolder(uri);
    const last = this.root?.uri.toString() ?? this.context.workspaceState.get<string>('projectMap.root');
    return roots.find(root => root.uri.toString() === last) ?? (vscode.window.activeTextEditor ? vscode.workspace.getWorkspaceFolder(vscode.window.activeTextEditor.document.uri) : undefined) ?? roots[0];
  }
  async open(uri?: vscode.Uri, revivedPanel?: vscode.WebviewPanel): Promise<void> {
    if (this.disposed) return;
    const next = this.pickRoot(uri);
    const changed = next?.uri.toString() !== this.root?.uri.toString();
    if (changed) {
      this.clearScheduledRefresh();
      this.cancelEnhancement();
      this.coordinator.cancel(); this.project = undefined; this.index.clear(); this.generation = 0;
      this.root = next;
      this.status = { state: 'idle', message: '', hasSnapshot: false };
      void this.context.workspaceState.update('projectMap.root', next?.uri.toString());
    }
    if (!this.panel) this.attachPanel(revivedPanel ?? vscode.window.createWebviewPanel(VIEW_TYPE, 'Project Map', vscode.ViewColumn.Active, { enableScripts: true, retainContextWhenHidden: false }));
    else this.panel.reveal(vscode.ViewColumn.Active);
    if (this.panel) this.panel.title = this.root ? `Project Map · ${this.root.name}` : 'Project Map';
    if (changed || !this.watchDisposables.length) this.watch();
    this.sendRoots();
    if (!this.root) { this.status = { state: 'idle', message: 'Open a workspace folder to create a map.', hasSnapshot: false }; this.post({ v: 1, type: 'status', ...this.status }); return; }
    if (changed || !this.project) await this.refresh(); else this.sendSnapshot();
  }
  async chooseWorkspace(): Promise<void> {
    const roots = this.roots();
    if (!roots.length) {
      const selected = await vscode.window.showOpenDialog({ canSelectFiles: false, canSelectFolders: true, canSelectMany: false, openLabel: 'Open Workspace' });
      if (selected?.[0]) await vscode.commands.executeCommand('vscode.openFolder', selected[0], false);
      return;
    }
    const selected = await vscode.window.showQuickPick(roots.map(root => ({ label: root.name, description: root.uri.path, root })), { placeHolder: 'Choose the workspace folder to map' });
    if (selected) await this.open(selected.root.uri);
  }
  private clearScheduledRefresh(): boolean {
    const scheduled = this.refreshScheduled;
    clearTimeout(this.refreshTimer); this.refreshTimer = undefined; this.refreshScheduled = false;
    return scheduled;
  }
  async refresh(): Promise<void> {
    this.clearScheduledRefresh();
    if (!this.panel || !this.root || this.disposed) return;
    this.cancelEnhancement();
    const run = this.coordinator.refresh(); this.pending = run;
    try { await run; } finally { if (this.pending === run) this.pending = undefined; }
  }
  private scheduleRefresh() {
    const wasScheduled = this.clearScheduledRefresh();
    if (!this.panel || !this.root || this.disposed || !this.autoRefresh()) {
      if (wasScheduled) {
        this.status = { state: 'idle', message: 'Automatic refresh paused.', hasSnapshot: !!this.project };
        this.post({ v: 1, type: 'status', ...this.status });
      }
      return;
    }
    this.cancelEnhancement();
    const configured = vscode.workspace.getConfiguration('projectMap', this.root.uri).get<number>('refreshDelay', 500);
    const delay = Number.isFinite(configured) ? Math.max(200, Math.min(5000, configured)) : 500;
    // Invalidate work immediately; wait for the burst of filesystem events before reading again.
    if (this.pending) this.coordinator.cancel();
    // This snapshot is already scheduled for replacement. Disable generation
    // before the debounce timer fires so a paid request cannot start in the gap.
    this.refreshScheduled = true;
    this.status = { state: 'scanning', message: 'Waiting for file changes to settle…', hasSnapshot: !!this.project };
    this.post({ v: 1, type: 'status', ...this.status });
    this.refreshTimer = setTimeout(() => { void this.refresh().catch(error => this.report(error)); }, delay);
  }
  private relative(uri: vscode.Uri): string | undefined {
    const root = this.root?.uri;
    if (!root || uri.scheme !== root.scheme || uri.authority !== root.authority) return;
    const prefix = root.path.replace(/\/$/, '') + '/';
    const matches = process.platform === 'win32' && root.scheme === 'file' ? uri.path.toLowerCase().startsWith(prefix.toLowerCase()) : uri.path.startsWith(prefix);
    return matches ? uri.path.slice(prefix.length) : undefined;
  }
  private watch() {
    this.watchDisposables.splice(0).forEach(item => item.dispose());
    if (!this.root || !this.panel) return;
    const isExcluded = createPathExclusionMatcher(this.exclusions());
    const changed = (uri: vscode.Uri) => {
      const relative = this.relative(uri);
      if (relative && !isExcluded(relative) && (shouldIncludePath(relative) || [...this.index.keys()].some(path => path.startsWith(relative + '/')))) this.scheduleRefresh();
    };
    const watcher = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(this.root, '**/*'));
    this.watchDisposables.push(watcher, watcher.onDidCreate(changed), watcher.onDidChange(changed), watcher.onDidDelete(changed));
    this.watchDisposables.push(vscode.workspace.onDidSaveTextDocument(document => changed(document.uri)));
    this.watchDisposables.push(vscode.workspace.onDidRenameFiles(event => { for (const file of event.files) { changed(file.oldUri); changed(file.newUri); } }));
  }
  async revealSource(value: unknown, copy = false): Promise<boolean> {
    if (!this.project || !this.root) return false;
    const project = this.project, generation = this.generation, rootId = this.root.uri.toString();
    const current = () => !this.disposed && this.project === project && this.generation === generation && this.root?.uri.toString() === rootId;
    const source = resolveSourceRequest(project, generation, this.index, value);
    if (!source) return false;
    if (copy) { await vscode.env.clipboard.writeText(`${source.path}:${source.line}`); if (current()) this.post({ v: 1, type: 'notice', message: 'Path and line copied.' }); return true; }
    try {
      const document = await vscode.workspace.openTextDocument(source.uri);
      // Remote providers may resolve after a refresh, root switch or panel close.
      if (!current()) return false;
      const line = Math.min(document.lineCount - 1, source.line - 1);
      const editor = await vscode.window.showTextDocument(document, { viewColumn: vscode.ViewColumn.Beside, preview: true, selection: new vscode.Range(line, 0, line, 0), preserveFocus: false });
      if (!current()) return false;
      editor.revealRange(new vscode.Range(line, 0, line, 0), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
      return true;
    } catch { if (current()) this.post({ v: 1, type: 'notice', message: 'This source is no longer available. Refresh the map.' }); return false; }
  }
  private cancelEnhancement() {
    const active = this.enhancement;
    if (!active) return;
    this.enhancement = undefined;
    active.controller.abort();
    this.post({ v: 1, type: 'enhancementResult', requestId: active.requestId, generation: active.generation, rootId: active.rootId,
      error: { code: 'cancelled', message: 'Analysis cancelled. Generate again when the current map is ready.' } });
  }
  private async enhance(message: Extract<ClientMessage, { type: 'enhance' }>) {
    const reply = (value: { result?: unknown; error?: { code: string; message: string } }) => this.post({ v: 1, type: 'enhancementResult',
      requestId: message.requestId, generation: message.generation, rootId: message.rootId, ...value });
    const project = this.project;
    if (!project || !this.ready || !this.panel?.visible || this.pending || this.refreshScheduled || message.generation !== this.generation || message.rootId !== this.root?.uri.toString()) {
      reply({ error: { code: 'stale', message: 'The map changed. Review the current snapshot before generating.' } }); return;
    }
    if (this.enhancement) { reply({ error: { code: 'busy', message: 'A request is already running.' } }); return; }
    const active = { requestId: message.requestId, generation: message.generation, rootId: message.rootId, controller: new AbortController() };
    this.enhancement = active;
    try {
      // The host builds the payload from its own snapshot. No source payload or
      // endpoint from the Webview is accepted; the key is never persisted.
      const result = await analyzeBusinessModules(project, { apiKey: message.apiKey, model: message.model, locale: message.locale, signal: active.controller.signal });
      if (this.enhancement === active && !this.disposed && this.project === project && this.generation === active.generation && this.root?.uri.toString() === active.rootId) reply({ result });
    } catch (error) {
      if (this.enhancement === active) {
        const code = error && typeof error === 'object' && 'code' in error && typeof error.code === 'string' ? error.code : 'network';
        const failure = new EnhancementError(code, message.locale);
        reply({ error: { code: failure.code, message: failure.message } });
      }
    } finally { if (this.enhancement === active) this.enhancement = undefined; }
  }
  private async message(value: unknown): Promise<void> {
    const message = parseClientMessage(value);
    if (!message || this.disposed) return;
    switch (message.type) {
      case 'enhance': await this.enhance(message); break;
      case 'cancelEnhancement': if (this.enhancement?.requestId === message.requestId) this.cancelEnhancement(); break;
      case 'enhancementLink': {
        const urls = { keys: 'https://openrouter.ai/settings/keys', credits: 'https://openrouter.ai/settings/credits', models: 'https://openrouter.ai/models' };
        await vscode.env.openExternal(vscode.Uri.parse(urls[message.target])); break;
      }
      case 'ready': this.ready = true; this.sendRoots(); this.sendSnapshot(); this.post({ v: 1, type: 'status', ...this.status }); break;
      case 'refresh': await this.refresh(); break;
      case 'cancel': this.clearScheduledRefresh(); this.coordinator.cancel(); break;
      case 'chooseWorkspace': await this.chooseWorkspace(); break;
      case 'selectRoot': { const root = this.roots().find(root => root.uri.toString() === message.rootId); if (root) await this.open(root.uri); break; }
      case 'openSettings': await vscode.commands.executeCommand('workbench.action.openSettings', `@ext:${this.context.extension.id}`); break;
      case 'openSource': if (!await this.revealSource(message)) this.post({ v: 1, type: 'notice', message: 'This map changed. Select the object again.' }); break;
      case 'copyLocation': await this.revealSource(message, true); break;
      case 'viewState':
        if (!this.roots().some(root => root.uri.toString() === message.rootId)) break;
        this.views.delete(message.rootId); this.views.set(message.rootId, message.state);
        while (this.views.size > 20) this.views.delete(this.views.keys().next().value!);
        clearTimeout(this.saveTimer); this.saveTimer = setTimeout(() => this.saveViews(), 250); break;
      case 'export': await this.export(); break;
    }
  }
  private async export() {
    const project = this.project;
    if (!project) return;
    const target = await vscode.window.showSaveDialog({ defaultUri: this.root ? vscode.Uri.joinPath(this.root.uri, 'project-map.json') : undefined, filters: { JSON: ['json'] }, saveLabel: 'Export Map' });
    if (!target) return;
    await vscode.workspace.fs.writeFile(target, new TextEncoder().encode(JSON.stringify(exportSnapshot(project), null, 2) + '\n'));
    this.post({ v: 1, type: 'notice', message: 'Map exported.' });
  }
  private saveViews() { clearTimeout(this.saveTimer); void this.context.workspaceState.update('projectMap.views', [...this.views]); }
  private report(error: unknown) {
    const message = error instanceof Error ? error.message : 'Project Map could not complete this action.';
    this.status = { state: 'error', message, hasSnapshot: !!this.project };
    this.post({ v: 1, type: 'status', ...this.status });
  }
  private closePanel() {
    this.cancelEnhancement();
    this.ready = false; this.panel = undefined;
    this.clearScheduledRefresh(); this.coordinator.cancel();
    this.watchDisposables.splice(0).forEach(item => item.dispose());
    this.panelDisposables.splice(0).forEach(item => item.dispose());
    this.project = undefined; this.index.clear(); this.generation = 0; this.saveViews();
  }
  diagnosticState() {
    return { generation: this.generation, rootId: this.root?.uri.toString(), status: this.status.state === 'idle' && this.project ? 'ready' : this.status.state,
      nodes: this.project?.nodes.map(({ id, kind, name, source }) => ({ id, kind, name, source })) ?? [], edgeCount: this.project?.edges.length ?? 0 };
  }
  dispose() {
    if (this.disposed) return; this.disposed = true;
    this.panel?.dispose(); this.closePanel(); this.coordinator.dispose(); clearTimeout(this.saveTimer);
  }
}

export function activate(context: vscode.ExtensionContext) {
  const map = new WorkspaceMap(context);
  context.subscriptions.push(map);
  context.subscriptions.push(vscode.commands.registerCommand('projectMap.open', (uri?: vscode.Uri) => map.open(uri instanceof vscode.Uri ? uri : undefined)));
  context.subscriptions.push(vscode.commands.registerCommand('projectMap.refresh', () => map.refresh()));
  context.subscriptions.push(vscode.commands.registerCommand('projectMap.chooseWorkspace', () => map.chooseWorkspace()));
  context.subscriptions.push(vscode.commands.registerCommand('projectMap._openSource', (value: unknown) => map.revealSource(value)));
  context.subscriptions.push(registerWorkspaceMapsSidebar());
  context.subscriptions.push(vscode.window.registerWebviewPanelSerializer(VIEW_TYPE, { deserializeWebviewPanel: async panel => { await map.open(undefined, panel); } }));
  // Read-only diagnostics make integrations observable without exposing source bodies.
  return { version: 1, getState: () => map.diagnosticState() };
}
