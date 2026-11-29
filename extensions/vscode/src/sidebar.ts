import * as vscode from 'vscode';

class WorkspaceMapsProvider implements vscode.TreeDataProvider<vscode.WorkspaceFolder>, vscode.Disposable {
  private readonly changed = new vscode.EventEmitter<vscode.WorkspaceFolder | undefined>();
  readonly onDidChangeTreeData = this.changed.event;
  private readonly rootsChanged: vscode.Disposable;
  private disposed = false;

  constructor() {
    this.rootsChanged = vscode.workspace.onDidChangeWorkspaceFolders(() => {
      if (!this.disposed) this.changed.fire(undefined);
    });
  }

  getChildren(element?: vscode.WorkspaceFolder): vscode.WorkspaceFolder[] {
    if (element || this.disposed) return [];
    return [...(vscode.workspace.workspaceFolders ?? [])];
  }

  getTreeItem(folder: vscode.WorkspaceFolder): vscode.TreeItem {
    const item = new vscode.TreeItem(folder.name, vscode.TreeItemCollapsibleState.None);
    item.id = folder.uri.toString();
    item.resourceUri = folder.uri;
    item.tooltip = folder.uri.toString();
    item.iconPath = new vscode.ThemeIcon('folder');
    item.command = { command: 'projectMap.open', title: 'Open Workspace Map', arguments: [folder.uri] };
    return item;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.rootsChanged.dispose();
    this.changed.dispose();
  }
}

export function registerWorkspaceMapsSidebar(): vscode.Disposable {
  // Listing roots needs no filesystem reads; analysis starts only after an explicit open command.
  const provider = new WorkspaceMapsProvider();
  try {
    const view = vscode.window.createTreeView('projectMap.workspaces', { treeDataProvider: provider });
    return vscode.Disposable.from(view, provider);
  } catch (error) {
    provider.dispose();
    throw error;
  }
}
