import test from 'node:test';
import assert from 'node:assert/strict';
import { formatRoute, parseRoute, exportGraph } from '../src/sharing.js';
import { importGitHub } from '../src/github.js';

const commit = 'a'.repeat(40);
test('public routes round-trip immutable commits and Unicode node identifiers', () => {
  const source = { type: 'github', owner: 'owner', repo: 'project', branch: 'feature/tools', commit };
  const node = 'skill:skills/你好/SKILL.md';
  const route = formatRoute(source, node);
  assert.ok(route.startsWith('#github/'));
  assert.deepEqual(parseRoute(route), { owner: 'owner', repo: 'project', branch: 'feature/tools', commit, node });
  assert.equal(formatRoute({ type: 'folder', path: '/private/local' }, node), '');
  assert.equal(parseRoute('#project-canvas'), null);
  for (const route of ['#github/../repo', '#github/owner/repo?commit=bad', '#github/%E0%A4/repo', '#github/owner/repo?node=' + 'x'.repeat(10000)]) assert.equal(parseRoute(route), null);
});

test('graph export retains provenance and evidence without bundling source contents', () => {
  const p = { meta: { name: 'Example', source: { type: 'github', owner: 'o', repo: 'r', commit } }, nodes: [{ id: 'a', kind: 'skill' }], edges: [{ from: 'a', to: 'b', evidence: { path: 'SKILL.md', line: 4, text: 'Reference.' } }], files: { 'secret.py': 'SOURCE_CONTENT_SENTINEL' } };
  const output = exportGraph(p);
  assert.equal(output.schemaVersion, 1);
  assert.deepEqual(output.nodes, p.nodes);
  assert.deepEqual(output.edges, p.edges);
  assert.equal(output.meta.source.commit, commit);
  assert.ok(!JSON.stringify(output).includes('SOURCE_CONTENT_SENTINEL'));
});

test('GitHub shared links read the requested commit and bounded imports keep agent metadata', async () => {
  const requests = [];
  const treeSHA = 'b'.repeat(40);
  const entries = Array.from({ length: 2001 }, (_, i) => ({ path: `src/${i}.py`, type: 'blob', mode: '100644', size: 3 }));
  entries.push({ path: 'AGENTS.md', type: 'blob', mode: '100644', size: 3 });
  const fetchImpl = async url => {
    requests.push(url);
    if (url.includes('/commits/')) return Response.json({ sha: commit, commit: { tree: { sha: treeSHA } } });
    if (url.includes('/git/trees/')) return Response.json({ tree: entries });
    return new Response('x=1');
  };
  const p = await importGitHub({ owner: 'owner', repo: 'repo', branch: 'main', commit }, { allowPartial: true, fetchImpl });
  assert.ok(requests[0].endsWith('/commits/' + commit));
  assert.equal(p.files.length, 2000);
  assert.ok(p.files.some(f => f.path === 'AGENTS.md'));
  assert.equal(p.stats.partial, true);
  assert.equal(p.stats.deferredFiles, 2);
  assert.equal(p.source.commit, commit);
  assert.ok(requests.filter(u => u.includes('raw.githubusercontent.com')).every(u => u.includes('/' + commit + '/')));
});
