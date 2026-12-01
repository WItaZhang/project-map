const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const identifier = value => typeof value === 'string' && value.length > 0 && value.length <= 8192;

function scriptPath(node) {
  const value = node?.source?.path ?? node?.sources?.[0]?.path;
  if (typeof value !== 'string' || !value || value.length > 1024 || /[\x00-\x1f\x7f]/.test(value)) return null;
  const path = value.replaceAll('\\', '/');
  if (path.startsWith('/') || path.endsWith('/') || /^[a-z][a-z\d+.-]*:/i.test(path)) return null;
  const segments = path.split('/');
  if (segments.includes('..')) return null;
  const clean = segments.filter(segment => segment && segment !== '.').join('/');
  if (!clean) return null;
  // Imported paths are UTF-8. A malformed legacy snapshot should not break
  // directory IDs or be confused with a real project-relative location.
  try { encodeURIComponent(clean); } catch { return null; }
  return clean;
}

/** Direct directory groups for Script nodes (legacy kind: module).
 * Groups are presentation data; their members are the original graph objects.
 * The empty path denotes the project root; null denotes an unknown location.
 */
export function buildScriptGroups(nodes = []) {
  const input = Array.isArray(nodes) ? nodes : [];
  const occupied = new Set(), occurrences = new Map(), paths = new Map(), directories = new Map();
  for (const node of input) if (identifier(node?.id)) {
    occupied.add(node.id); occurrences.set(node.id, (occurrences.get(node.id) || 0) + 1);
  }
  for (const node of input) {
    if (node?.kind !== 'module' || node.isScriptGroup || !identifier(node.id) || occurrences.get(node.id) !== 1) continue;
    const sourcePath = scriptPath(node);
    const path = sourcePath === null ? null : sourcePath.split('/').slice(0, -1).join('/');
    paths.set(node.id, sourcePath);
    if (!directories.has(path)) directories.set(path, []);
    directories.get(path).push(node);
  }
  const sorted = [...directories].sort(([a], [b]) => a === b ? 0 : a === null ? 1 : b === null ? -1 : compare(a, b));
  return sorted.map(([path, members]) => {
    const base = `script-folder:${path === null ? '?' : encodeURIComponent(path)}`;
    let id = base;
    while (occupied.has(id)) id += ':group';
    occupied.add(id);
    members.sort((a, b) => {
      const left = paths.get(a.id) ?? '', right = paths.get(b.id) ?? '';
      return compare(left.split('/').at(-1), right.split('/').at(-1)) || compare(left, right) || compare(a.id, b.id);
    });
    return {
      id, path, label: path === null ? '?' : path || '.',
      parentPath: path ? path.split('/').slice(0, -1).join('/') : null,
      depth: path ? path.split('/').length : 0,
      memberIds: members.map(node => node.id), members,
    };
  });
}

/** Project an overview without changing source nodes, edges or their IDs.
 * Call this with the filtered node subset before applying the canvas limit.
 * Focus views should use the original graph instead. Projected edges expose
 * originalEdge for evidence/navigation; internal edges stay in internalEdges.
 */
export function projectScriptGroups(nodes = [], edges = [], collapsedIds = new Set()) {
  const input = Array.isArray(nodes) ? nodes : [], relations = Array.isArray(edges) ? edges : [];
  const groups = buildScriptGroups(input), nodeToGroup = new Map(), proxies = new Map(), internalEdges = new Map();
  const collapsed = collapsedIds instanceof Set ? collapsedIds : new Set(Array.isArray(collapsedIds) ? collapsedIds : []);
  for (const group of groups) {
    for (const id of group.memberIds) nodeToGroup.set(id, group.id);
    if (!collapsed.has(group.id)) continue;
    proxies.set(group.id, {
      id: group.id, kind: 'module', isScriptGroup: true, groupId: group.id,
      name: group.label, label: group.label, description: '', source: { path: group.path ?? '' },
      memberIds: [...group.memberIds], internalEdgeCount: 0,
    });
    internalEdges.set(group.id, []);
  }
  const projectedNodes = [], emitted = new Set();
  for (const node of input) {
    const groupId = nodeToGroup.get(node?.id), proxy = proxies.get(groupId);
    if (!proxy) { projectedNodes.push(node); continue; }
    if (!emitted.has(groupId)) { projectedNodes.push(proxy); emitted.add(groupId); }
  }
  const present = new Set(input.map(node => node?.id).filter(identifier));
  const endpoint = id => proxies.has(nodeToGroup.get(id)) ? nodeToGroup.get(id) : id;
  const projectedEdges = [];
  for (const edge of relations) {
    if (!edge || !present.has(edge.from) || !present.has(edge.to)) continue;
    const from = endpoint(edge.from), to = endpoint(edge.to);
    if (from === to && proxies.has(from)) {
      internalEdges.get(from).push(edge); proxies.get(from).internalEdgeCount++;
    } else if (from === edge.from && to === edge.to) projectedEdges.push(edge);
    else projectedEdges.push({ ...edge, from, to, originalEdge: edge });
  }
  return { nodes: projectedNodes, edges: projectedEdges, groups, nodeToGroup, internalEdges };
}
