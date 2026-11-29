import test from 'node:test';
import assert from 'node:assert/strict';
import { parseClientMessage, resolveSourceRequest, sanitizeViewState, exportSnapshot } from '../src/protocol.ts';

const project = {
  meta: { name: 'Private Workspace', notes: ['static only'] },
  nodes: [{ id: 'agent:one', kind: 'agent', name: '审查员', source: { path: '.claude/agents/审查.md', line: 4 }, sources: [{ path: '.claude/agents/审查.md', line: 4 }, { path: '.agents/review.md', line: 2 }] }],
  edges: [{ id: 'edge:1', from: 'agent:one', to: 'agent:one', evidence: { path: 'src/工具.ts', line: 7, text: 'reference' } }],
  files: { '.claude/agents/审查.md': 'private source body', 'src/工具.ts': 'code' },
};
const index = new Map([['.claude/agents/审查.md', 'remote://workspace/审查.md'], ['.agents/review.md', 'remote://workspace/review.md'], ['src/工具.ts', 'remote://workspace/工具.ts']]);
const message = { v: 1, type: 'openSource', generation: 3, nodeId: 'agent:one' };
const view = () => ({ version: 1, locale: 'en', query: 'agent', filter: 'all', selected: null, view: 'overview', inspectorTab: 'details', relationQuery: '', transform: { x: 10, y: -20, k: 1 }, positions: [], inspectorCollapsed: false });

test('protocol accepts only explicit versioned capabilities and bounded identifiers', () => {
  for (const type of ['ready', 'refresh', 'cancel', 'chooseWorkspace', 'export', 'openSettings']) assert.deepEqual(parseClientMessage({ v: 1, type }), { v: 1, type });
  assert.deepEqual(parseClientMessage(message), message);
  for (const input of [null, [], {}, { ...message, v: 2 }, { v: 1, type: 'executeCommand', command: 'workbench.action.closeWindow' }, { ...message, path: '/etc/passwd' }, { ...message, generation: -1 }, { ...message, generation: NaN }, { ...message, nodeId: 'a'.repeat(10000) }, { ...message, edgeId: 'edge:1' }, { ...message, sourceIndex: -1 }, { ...message, sourceIndex: 1.5 }]) assert.equal(parseClientMessage(input), undefined, JSON.stringify(input)?.slice(0,120));
});
test('source resolution uses authoritative URI map, source index and current generation', () => {
  assert.deepEqual(resolveSourceRequest(project, 3, index, message), { uri: 'remote://workspace/审查.md', path: '.claude/agents/审查.md', line: 4 });
  assert.equal(resolveSourceRequest(project, 4, index, message), undefined);
  assert.deepEqual(resolveSourceRequest(project, 3, index, { ...message, sourceIndex: 1 }), { uri: 'remote://workspace/review.md', path: '.agents/review.md', line: 2 });
  assert.deepEqual(resolveSourceRequest(project, 3, index, { v: 1, type: 'openSource', generation: 3, edgeId: 'edge:1' }), { uri: 'remote://workspace/工具.ts', path: 'src/工具.ts', line: 7 });
  for (const request of [{ ...message, nodeId: 'missing' }, { ...message, sourceIndex: 999 }]) assert.equal(resolveSourceRequest(project, 3, index, request), undefined);
});
test('malformed snapshot source locations cannot escape or invent a mapped file', () => {
  for (const source of [{ path: '../outside.md', line: 1 }, { path: '/etc/passwd', line: 1 }, { path: 'missing.md', line: 1 }, { path: '.claude/agents/审查.md', line: 0 }, { path: '.claude/agents/审查.md', line: Infinity }]) {
    const bad = { ...project, nodes: [{ ...project.nodes[0], source, sources: [source] }] };
    assert.equal(resolveSourceRequest(bad, 3, index, message), undefined);
  }
});
test('persistent view state is explicitly whitelisted and bounded, without source content', () => {
  assert.deepEqual(sanitizeViewState(view()), view());
  const input = { ...view(), files: project.files, description: 'private', selected: { id: 'agent:one', kind: 'agent', name: '审查员', path: '.claude/agents/审查.md', symbol: '', description: 'private' } };
  const saved = sanitizeViewState(input);
  assert.ok(saved); assert.equal(saved.files, undefined); assert.equal(saved.description, undefined); assert.equal(saved.selected.description, undefined);
  for (const bad of [{ ...view(), version: 2 }, { ...view(), query: 'x'.repeat(513) }, { ...view(), transform: { x: Infinity, y: 0, k: 1 } }, { ...view(), transform: { x: 0, y: 0, k: 999 } }, { ...view(), positions: Array.from({length:37},()=>({id:'x',x:0,y:0})) }, { ...view(), filter: 'invalid' }]) assert.equal(sanitizeViewState(bad), undefined);
  const result=parseClientMessage({v:1,type:'viewState',rootId:'workspace:1',state:input});
  assert.equal(result.state.files, undefined);
});
test('export carries graph evidence and schema version, never full source files', () => {
  const output=exportSnapshot(project);
  assert.equal(output.schemaVersion,1); assert.equal(output.nodes.length,1); assert.equal(output.edges[0].evidence.line,7);
  assert.equal(output.files,undefined); assert.ok(!JSON.stringify(output).includes('private source body'));
});
