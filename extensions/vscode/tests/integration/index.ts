import * as vscode from 'vscode';
import assert from 'node:assert/strict';
interface NodeSummary { id: string; name?: string; kind: string; source?: { path: string; line?: number } }
interface DiagnosticState { generation: number; rootId?: string; status: string; nodes: NodeSummary[]; edgeCount: number }
interface ExtensionApi { version: number; getState(): DiagnosticState }
const waitFor = async (condition: () => boolean, label: string) => {
  const until = Date.now() + 15000;
  while (!condition()) { if (Date.now() > until) throw new Error(`Timed out: ${label}`); await new Promise(resolve => setTimeout(resolve, 80)); }
};

export async function run(): Promise<void> {
  const extension = vscode.extensions.getExtension<ExtensionApi>('project-map-local.project-map');
  assert.ok(extension, 'local extension is installed in the Development Host');
  const api = await extension.activate();
  assert.equal(api.version, 1);
  const roots = vscode.workspace.workspaceFolders;
  assert.ok(roots && roots.length === 2, 'isolated multi-root fixture loaded');
  const root = roots[0]!.uri, other = roots[1]!.uri;
  const commands = await vscode.commands.getCommands(true);
  assert.ok(commands.includes('projectMap.open'));
  assert.ok(commands.includes('projectMap.refresh'));
  console.log('PASS activation and command registration');

  await vscode.commands.executeCommand('projectMap.open', root);
  await waitFor(() => api.getState().status === 'ready', 'initial map');
  const initial = api.getState();
  assert.equal(initial.rootId, root.toString());
  const skill = initial.nodes.find(node => node.kind === 'skill' && node.name === 'review-workspace');
  assert.ok(skill);
  assert.ok(initial.nodes.some(node => node.name === 'read_report'));
  assert.ok(initial.edgeCount > 0);
  console.log('PASS workspace scan and real isolated parser');

  const opened = await vscode.commands.executeCommand('projectMap._openSource', { v: 1, type: 'openSource', generation: initial.generation, nodeId: skill.id });
  assert.equal(opened, true);
  assert.equal(vscode.window.activeTextEditor?.document.uri.toString(), vscode.Uri.joinPath(root, '.claude', 'skills', 'review', 'SKILL.md').toString());
  assert.equal(vscode.window.activeTextEditor?.selection.active.line, 0);
  const editorBefore = vscode.window.activeTextEditor?.document.uri.toString();
  assert.equal(await vscode.commands.executeCommand('projectMap._openSource', { v: 1, type: 'openSource', generation: initial.generation, nodeId: skill.id, path: '/etc/passwd' }), false);
  assert.equal(vscode.window.activeTextEditor?.document.uri.toString(), editorBefore);
  console.log('PASS native source navigation and rejected path injection');

  const created = vscode.Uri.joinPath(root, 'src', 'changed.py');
  const renamed = vscode.Uri.joinPath(root, 'src', 'renamed.py');
  const source = 'from mcp.server.fastmcp import FastMCP\nmcp=FastMCP("test")\n@mcp.tool()\ndef saved_tool():\n    return 1\n';
  await vscode.workspace.fs.writeFile(created, new TextEncoder().encode(source));
  await waitFor(() => api.getState().nodes.some(node => node.name === 'saved_tool'), 'new file updates map');
  assert.equal(await vscode.commands.executeCommand('projectMap._openSource', { v: 1, type: 'openSource', generation: initial.generation, nodeId: skill.id }), false);
  const document = await vscode.workspace.openTextDocument(created);
  const edit = new vscode.WorkspaceEdit();
  edit.replace(created, new vscode.Range(document.positionAt(0), document.positionAt(document.getText().length)), source.replace('saved_tool', 'updated_tool'));
  assert.equal(await vscode.workspace.applyEdit(edit), true);
  assert.equal(await document.save(), true);
  await waitFor(() => api.getState().nodes.some(node => node.name === 'updated_tool') && !api.getState().nodes.some(node => node.name === 'saved_tool'), 'saved document refresh');
  await vscode.workspace.fs.rename(created, renamed);
  await waitFor(() => api.getState().nodes.some(node => node.source?.path === 'src/renamed.py') && !api.getState().nodes.some(node => node.source?.path === 'src/changed.py'), 'rename updates map');
  await vscode.workspace.fs.delete(renamed);
  await waitFor(() => !api.getState().nodes.some(node => node.name === 'updated_tool'), 'delete removes node');
  console.log('PASS create, save, rename, delete and stale source rejection');

  await vscode.commands.executeCommand('projectMap.open', other);
  await waitFor(() => api.getState().status === 'ready' && api.getState().rootId === other.toString(), 'second root');
  assert.ok(api.getState().nodes.some(node => node.name === 'second-root'));
  assert.ok(!api.getState().nodes.some(node => node.name === 'read_report'));
  await vscode.commands.executeCommand('workbench.action.closeActiveEditor');
  await vscode.commands.executeCommand('projectMap.open', other);
  await waitFor(() => api.getState().status === 'ready' && api.getState().nodes.some(node => node.name === 'second-root'), 'reopen');
  console.log('PASS isolated root switching and panel reopen');

  await assert.rejects(vscode.workspace.fs.stat(vscode.Uri.joinPath(root, 'EXECUTED.txt')));
  console.log('PASS workspace code was never executed');
}
