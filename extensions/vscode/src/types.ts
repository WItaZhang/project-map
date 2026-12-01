export interface SourceLocation { path: string; line?: number; endLine?: number; text?: string }
export interface GraphNode {
  id: string; kind: string; name?: string; description?: string;
  source?: SourceLocation; sources?: SourceLocation[]; attributes?: Record<string, unknown>;
  [key: string]: unknown;
}
export interface GraphEdge {
  id: string; from: string; to: string; label?: string; type?: string; evidence?: SourceLocation;
  [key: string]: unknown;
}
export interface GraphProject {
  meta: { name: string; stats?: Record<string, unknown>; notes?: string[]; [key: string]: unknown };
  nodes: GraphNode[]; edges: GraphEdge[]; files: Record<string, string>;
}
export interface SourceFile { path: string; text: string }
export interface ScanStats {
  filesRead: number; skippedFiles: number; totalBytes: number; readErrors: number;
  partial: boolean; deferredFiles: number; deferredPaths: string[]; truncatedEntries: boolean;
}
export interface ScanResult<U> { files: SourceFile[]; index: Map<string, U>; stats: ScanStats; notes: string[] }
export interface WorkspaceReader<U> {
  join(parent: U, name: string): U;
  readDirectory(uri: U): PromiseLike<[string, number][]>;
  stat(uri: U): PromiseLike<{ type: number; size: number }>;
  readFile(uri: U): PromiseLike<Uint8Array>;
}
export interface ScanOptions {
  signal?: AbortSignal; exclude?: readonly string[];
  onProgress?: (progress: { phase: string; done: number; total?: number }) => void;
}
export interface RootDescriptor { id: string; label: string }
export interface ViewState {
  version: 1; locale: 'en' | 'zh'; query: string; filter: string;
  selected: null | { id: string; kind: string; name: string; path: string; symbol: string };
  view: 'overview' | 'focus'; inspectorTab: 'details' | 'relations' | 'source'; relationQuery: string;
  transform: { x: number; y: number; k: number };
  positions: { id: string; x: number; y: number }[]; inspectorCollapsed: boolean;
  panelWidths?: { sidebar?: number; inspector?: number };
}
export type HostMessage =
  | { v: 1; type: 'enhancementResult'; requestId: string; generation: number; rootId: string; result?: unknown; error?: { code: string; message: string } }
  | { v: 1; type: 'snapshot'; generation: number; project: GraphProject; root: RootDescriptor; autoRefresh: boolean; viewState?: ViewState }
  | { v: 1; type: 'roots'; roots: RootDescriptor[]; selectedRoot?: string; locale: string; autoRefresh: boolean }
  | { v: 1; type: 'status'; state: 'scanning' | 'parsing' | 'idle' | 'error'; message: string; progress?: number; hasSnapshot: boolean }
  | { v: 1; type: 'notice'; message: string };
export type ClientMessage =
  | { v: 1; type: 'enhance'; requestId: string; generation: number; rootId: string; apiKey: string; model: string; consent: true; locale: 'en' | 'zh' }
  | { v: 1; type: 'cancelEnhancement'; requestId: string }
  | { v: 1; type: 'enhancementLink'; target: 'keys' | 'credits' | 'models' }
  | { v: 1; type: 'ready' | 'refresh' | 'cancel' | 'chooseWorkspace' | 'export' | 'openSettings' }
  | { v: 1; type: 'selectRoot'; rootId: string }
  | { v: 1; type: 'viewState'; rootId: string; state: ViewState }
  | { v: 1; type: 'openSource' | 'copyLocation'; generation: number; nodeId: string; sourceIndex?: number }
  | { v: 1; type: 'openSource' | 'copyLocation'; generation: number; edgeId: string };
