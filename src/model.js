export const KINDS = {
  skill: { label: 'Skill', color: '#8d75c2' },
  agent: { label: 'Agent', color: '#499c9e' },
  tool: { label: '工具', color: '#6494cf' },
  mcp: { label: 'MCP', color: '#c69760' },
  plugin: { label: '插件', color: '#b785ae' },
  command: { label: '命令', color: '#789f62' },
  instruction: { label: '指令', color: '#b69561' },
  hook: { label: 'Hook', color: '#b47e65' },
  module: { label: '脚本', color: '#8b9aaf' },
  resource: { label: '资源', color: '#91a092' },
  config: { label: '配置', color: '#75a586' },
};
export const KIND_ORDER = Object.keys(KINDS);
export function sourceContext(path = '') {
  if (/(?:^|\/)(?:tests?|__tests__|fixtures)\/|(?:^|\/)(?:test_[^/]+|[^/]+\.(?:test|spec))\.[^/]+$/.test(path)) return '测试代码';
  if (/(?:^|\/)(?:examples?|demos?)\//.test(path)) return '示例代码';
  return '';
}

export function orderNodes(nodes, edges = []) {
  const degree = new Map();
  for (const edge of edges) for (const id of [edge.from, edge.to]) degree.set(id, (degree.get(id) || 0) + 1);
  const rank = kind => KIND_ORDER.includes(kind) ? KIND_ORDER.indexOf(kind) : KIND_ORDER.length;
  const contextRank = node => ({ '测试代码': 2, '示例代码': 1 }[sourceContext(node.source?.path)] || 0);
  return [...nodes].sort((a, b) => rank(a.kind) - rank(b.kind) || contextRank(a) - contextRank(b) || (degree.get(b.id) || 0) - (degree.get(a.id) || 0) || a.id.localeCompare(b.id));
}
