import type { ClientMessage, GraphProject, ViewState } from './types.ts';
import { normalizePath } from '../vendor/project-map/importer.js';

const KINDS = new Set(['all', 'skill', 'agent', 'tool', 'mcp', 'plugin', 'command', 'instruction', 'hook', 'module', 'resource', 'config']);
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const string = (value: unknown, max: number): value is string => typeof value === 'string' && value.length <= max;
const number = (value: unknown, min: number, max: number): value is number => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
const identifier = (value: unknown): value is string => string(value, 8192) && value.length > 0 && !/[\x00-\x1f\x7f]/.test(value);
const only = (object: Record<string, unknown>, keys: string[]) => Object.keys(object).every(key => keys.includes(key));
const requestId = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9-]{1,80}$/.test(value);

export function sanitizeViewState(value: unknown): ViewState | undefined {
  if (!record(value) || value.version !== 1 || typeof value.locale !== 'string' || !['en', 'zh'].includes(value.locale) ||
      !string(value.query, 512) || !string(value.relationQuery, 512) || typeof value.filter !== 'string' || !KINDS.has(value.filter) ||
      typeof value.view !== 'string' || !['overview', 'focus'].includes(value.view) || typeof value.inspectorTab !== 'string' || !['details', 'relations', 'source'].includes(value.inspectorTab) ||
      typeof value.inspectorCollapsed !== 'boolean' || !record(value.transform) ||
      !number(value.transform.x, -1e6, 1e6) || !number(value.transform.y, -1e6, 1e6) || !number(value.transform.k, .18, 2.8) ||
      !Array.isArray(value.positions) || value.positions.length > 36) return;
  const positions: ViewState['positions'] = [];
  for (const item of value.positions) {
    if (!record(item) || !string(item.id, 2048) || !number(item.x, -1e6, 1e6) || !number(item.y, -1e6, 1e6)) return;
    positions.push({ id: item.id, x: item.x, y: item.y });
  }
  let selected: ViewState['selected'] = null;
  if (value.selected !== null) {
    const s = value.selected;
    if (!record(s) || !string(s.id, 2048) || !string(s.kind, 64) || !string(s.name, 512) || !string(s.path, 1024) || !string(s.symbol, 512)) return;
    selected = { id: s.id, kind: s.kind, name: s.name, path: s.path, symbol: s.symbol };
  }
  const result: ViewState = {
    version: 1, locale: value.locale as ViewState['locale'], query: value.query, filter: String(value.filter), selected,
    view: value.view as ViewState['view'], inspectorTab: value.inspectorTab as ViewState['inspectorTab'], relationQuery: value.relationQuery,
    transform: { x: value.transform.x, y: value.transform.y, k: value.transform.k }, positions, inspectorCollapsed: value.inspectorCollapsed,
  };
  if (value.panelWidths !== undefined) {
    if (!record(value.panelWidths)) return;
    const widths: NonNullable<ViewState['panelWidths']> = {};
    for (const [side, min, max] of [['sidebar', 200, 480], ['inspector', 260, 600]] as const) {
      if (value.panelWidths[side] !== undefined) {
        if (!number(value.panelWidths[side], min, max)) return;
        widths[side] = value.panelWidths[side];
      }
    }
    result.panelWidths = widths;
  }
  return result;
}

export function parseClientMessage(value: unknown): ClientMessage | undefined {
  if (!record(value) || value.v !== 1 || typeof value.type !== 'string') return;
  if (value.type === 'enhance') {
    if (!only(value, ['v', 'type', 'requestId', 'generation', 'rootId', 'apiKey', 'model', 'consent', 'locale']) ||
        !requestId(value.requestId) || !Number.isSafeInteger(value.generation) || Number(value.generation) < 1 ||
        !identifier(value.rootId) || value.consent !== true || (value.locale !== 'en' && value.locale !== 'zh') ||
        !string(value.apiKey, 512) || !/^[\x21-\x7e]{8,512}$/.test(value.apiKey) ||
        !string(value.model, 128) || !/^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._:-]*$/.test(value.model)) return;
    return value as ClientMessage;
  }
  if (value.type === 'cancelEnhancement') return only(value, ['v', 'type', 'requestId']) && requestId(value.requestId) ? value as ClientMessage : undefined;
  if (value.type === 'enhancementLink') return only(value, ['v', 'type', 'target']) && typeof value.target === 'string' && ['keys', 'credits', 'models'].includes(value.target) ? value as ClientMessage : undefined;
  if (['ready', 'refresh', 'cancel', 'chooseWorkspace', 'export', 'openSettings'].includes(value.type)) {
    return only(value, ['v', 'type']) ? value as ClientMessage : undefined;
  }
  if (value.type === 'selectRoot') return only(value, ['v', 'type', 'rootId']) && identifier(value.rootId) ? value as ClientMessage : undefined;
  if (value.type === 'viewState') {
    if (!only(value, ['v', 'type', 'rootId', 'state']) || !identifier(value.rootId)) return;
    const state = sanitizeViewState(value.state);
    return state ? { v: 1, type: 'viewState', rootId: value.rootId, state } : undefined;
  }
  if (!['openSource', 'copyLocation'].includes(value.type) || !Number.isSafeInteger(value.generation) || Number(value.generation) < 1) return;
  if (identifier(value.nodeId) && only(value, ['v', 'type', 'generation', 'nodeId', 'sourceIndex'])) {
    if (value.sourceIndex !== undefined && (!Number.isSafeInteger(value.sourceIndex) || Number(value.sourceIndex) < 0 || Number(value.sourceIndex) > 1024)) return;
    return value as ClientMessage;
  }
  if (identifier(value.edgeId) && only(value, ['v', 'type', 'generation', 'edgeId'])) return value as ClientMessage;
}

export function resolveSourceRequest<U>(project: GraphProject, generation: number, index: ReadonlyMap<string, U>, input: unknown): { uri: U; path: string; line: number } | undefined {
  const message = parseClientMessage(input);
  if (!message || !['openSource', 'copyLocation'].includes(message.type) || !('generation' in message) || message.generation !== generation) return;
  let source;
  if ('nodeId' in message) {
    const node = project.nodes.find(node => node.id === message.nodeId);
    const sources = node?.sources?.length ? node.sources : node?.source ? [node.source] : [];
    source = sources[message.sourceIndex ?? 0];
  } else if ('edgeId' in message) source = project.edges.find(edge => edge.id === message.edgeId)?.evidence;
  if (!source || typeof source.path !== 'string') return;
  try { if (normalizePath(source.path) !== source.path) return; } catch { return; }
  const uri = index.get(source.path), line = source.line ?? 1;
  if (uri === undefined || !Number.isSafeInteger(line) || line < 1) return;
  return { uri, path: source.path, line };
}

export function exportSnapshot(project: GraphProject) {
  return { schemaVersion: 1, meta: project.meta, nodes: project.nodes, edges: project.edges };
}
