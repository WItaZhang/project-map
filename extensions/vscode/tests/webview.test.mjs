import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { createApp } from '../vendor/project-map/ui.js';
import { mountWebview } from '../webview/main.js';

const project = {
  meta: { name: 'Workspace', notes: [] },
  nodes: [
    { id: 'skill:old', kind: 'skill', name: 'review', description: '<img src="https://invalid.test/leak">', source: { path: 'skills/review/SKILL.md', line: 2 }, sources: [{ path: 'skills/review/SKILL.md', line: 2 }, { path: 'skills/review/extra.md', line: 4 }], attributes: {} },
    { id: 'tool:old', kind: 'tool', name: 'inspect', source: { path: 'src/tools.py', line: 3 }, attributes: { symbol: 'inspect' } },
  ],
  edges: [{ id: 'e1', from: 'skill:old', to: 'tool:old', type: 'mentions-tool', label: 'Mentions', evidence: { path: 'skills/review/SKILL.md', line: 4, text: 'Call inspect.' } }],
  files: { 'skills/review/SKILL.md': '# Skill\nreview\nbody\nCall inspect.', 'skills/review/extra.md': 'one\ntwo\nthree\nextra', 'src/tools.py': '# private source marker\n@tool\ndef inspect():\n  return []' },
};

function environment(t) {
  const window = new Window({ url: 'https://webview.invalid', settings: { disableJavaScriptEvaluation: true, disableJavaScriptFileLoading: true, disableCSSFileLoading: true } });
  const previous = new Map();
  for (const [key, value] of Object.entries({ window, document: window.document, localStorage: window.localStorage, navigator: window.navigator, ResizeObserver: window.ResizeObserver, requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window) })) {
    previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { value, writable: true, configurable: true });
  }
  const root = document.createElement('div'); document.body.append(root);
  t.after(async () => { await window.happyDOM.abort(); for (const [key, value] of previous) { if (value) Object.defineProperty(globalThis, key, value); else delete globalThis[key]; } });
  return { root, window };
}

function core(t, handlers = {}) {
  const env = environment(t);
  const app = createApp(env.root, handlers, { embedded: true });
  t.after(() => app.dispose?.());
  app.setLocale('en', false); app.setProject(structuredClone(project));
  return { ...env, app };
}

test('embedded source actions send host-owned node, source index and edge identifiers', t => {
  const opened = [], copied = [];
  const { root, app } = core(t, { onOpenSource: value => opened.push(value), onCopyLocation: value => copied.push(value) });
  app.restoreSelection('skill:old');
  root.querySelector('[data-action="open-editor-source"]').click();
  assert.deepEqual(opened.pop(), { nodeId: 'skill:old', sourceIndex: 0 });
  root.querySelector('.related-source').click();
  root.querySelector('[data-action="open-editor-source"]').click();
  assert.deepEqual(opened.pop(), { nodeId: 'skill:old', sourceIndex: 1 });
  app.restoreSelection('skill:old'); root.querySelector('.relation-evidence').click();
  root.querySelector('[data-action="open-editor-source"]').click();
  root.querySelector('[data-action="copy-editor-location"]').click();
  assert.deepEqual(opened.pop(), { edgeId: 'e1' });
  assert.deepEqual(copied.pop(), { edgeId: 'e1' });
  assert.equal(root.querySelector('.topbar').hidden, true, 'Browser navigation is absent in the editor shell');
});

test('view state preserves query, filter, selected semantic identity and zoom after new snapshot IDs', t => {
  const { root, window, app } = core(t);
  root.querySelector('.filter-chip[data-kind="skill"]').click();
  const search = root.querySelector('.search-box input'); search.value = 'review'; search.dispatchEvent(new window.Event('input'));
  app.restoreSelection('skill:old'); root.querySelector('[data-action="zoom-in"]').click();
  const before = app.captureViewState();
  const next = structuredClone(project);
  next.nodes[0].id = 'skill:new-offset'; next.nodes[0].source.line = 10; next.nodes[0].sources[0].line = 10;
  next.edges[0].from = 'skill:new-offset'; next.edges[0].id = 'e2';
  app.setProject(next, { preserveView: true });
  const after = app.captureViewState();
  assert.equal(app.getSelection(), 'skill:new-offset');
  assert.equal(after.query, 'review'); assert.equal(after.filter, 'skill');
  assert.equal(after.transform.k, before.transform.k);
  assert.equal(after.selected.path, 'skills/review/SKILL.md');
  assert.equal(after.selected.name, 'review');
  assert.equal(search.value, 'review');
});

test('ambiguous semantic fallback clears selection instead of choosing an unrelated symbol', t => {
  const { app } = core(t); app.restoreSelection('skill:old');
  const saved = app.captureViewState();
  const next = structuredClone(project);
  next.nodes[0].id = 'candidate:a'; next.nodes.push({ ...structuredClone(next.nodes[0]), id: 'candidate:b' });
  next.edges = [];
  app.setProject(next); app.restoreViewState(saved);
  assert.equal(app.getSelection(), null);
  assert.equal(app.captureViewState().view, 'overview');
});

test('persisted UI state contains bounded preferences and identifiers without source or descriptions', t => {
  const { app } = core(t); app.restoreSelection('tool:old');
  const clean = app.captureViewState();
  assert.equal(clean.version, 1);
  assert.equal(Object.hasOwn(clean, 'project'), false); assert.equal(Object.hasOwn(clean, 'files'), false);
  assert.ok(!JSON.stringify(clean).includes('private source marker'));
  assert.ok(!JSON.stringify(clean).includes('https://invalid.test/leak'));
  app.restoreViewState({ ...clean, query: 'x'.repeat(5000), transform: { x: Infinity, y: NaN, k: 9999 }, positions: Array.from({ length: 100 }, (_, i) => ({ id: String(i), x: Infinity, y: NaN })) });
  const bounded = app.captureViewState();
  assert.ok(bounded.query.length <= 512);
  assert.ok(Number.isFinite(bounded.transform.x) && Number.isFinite(bounded.transform.y));
  assert.ok(bounded.transform.k >= .18 && bounded.transform.k <= 2.8);
  assert.ok(bounded.positions.length <= 36);
});

test('imported names and source stay literal text and cannot create active HTML', t => {
  const { root, app } = core(t);
  const attack = structuredClone(project); attack.nodes[0].name = '<script>window.pwned=1</script>'; attack.files['skills/review/SKILL.md'] = '<img onerror="window.pwned=1" src="https://invalid.test">';
  app.setProject(attack); app.restoreSelection('skill:old'); root.querySelector('[data-tab="source"]').click();
  assert.equal(root.querySelectorAll('script,img,iframe').length, 0);
  assert.match(root.querySelector('.source-code').textContent, /<img onerror/);
});

test('disposing the shared UI removes global keyboard handling and its observers', t => {
  const env = environment(t); const observers = [];
  globalThis.ResizeObserver = class { constructor(fn) { this.callback = fn; this.disconnected = false; observers.push(this); } observe() {} disconnect() { this.disconnected = true; } };
  const app = createApp(env.root, {}, { embedded: true }); app.setProject(structuredClone(project));
  const shell = env.root.querySelector('.app-shell');
  app.dispose(); app.dispose();
  env.window.dispatchEvent(new env.window.KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
  assert.equal(shell.classList.contains('sidebar-open'), false);
  assert.ok(observers.length >= 2); assert.ok(observers.every(observer => observer.disconnected));
});

function wrapper(t, initialState) {
  const env = environment(t), sent = [], stored = [];
  const vscode = { postMessage: message => sent.push(message), getState: () => initialState, setState: state => stored.push(structuredClone(state)) };
  const controller = mountWebview(env.root, vscode);
  t.after(() => controller.dispose());
  const host = data => env.window.dispatchEvent(new env.window.MessageEvent('message', { data }));
  return { ...env, controller, host, sent, stored };
}

test('Webview uses versioned native commands and snapshot generation without sending arbitrary paths', t => {
  const { root, controller, host, sent } = wrapper(t);
  assert.deepEqual(sent.shift(), { v: 1, type: 'ready' });
  host({ v: 1, type: 'roots', roots: [{ id: 'root:a', label: '<b>Folder A</b>' }, { id: 'root:b', label: 'Folder B' }], selectedRoot: 'root:a', locale: 'en', autoRefresh: true });
  host({ v: 1, type: 'snapshot', generation: 7, project: structuredClone(project), root: { id: 'root:a', label: 'Folder A' }, autoRefresh: true });
  controller.app.restoreSelection('skill:old'); root.querySelector('[data-action="open-editor-source"]').click();
  assert.deepEqual(sent.at(-1), { v: 1, type: 'openSource', generation: 7, nodeId: 'skill:old', sourceIndex: 0 });
  root.querySelector('[data-host-action="refresh"]').click();
  assert.deepEqual(sent.at(-1), { v: 1, type: 'refresh' });
  const select = root.querySelector('[data-host-action="selectRoot"]'); select.value = 'root:b'; select.dispatchEvent(new window.Event('change'));
  assert.deepEqual(sent.at(-1), { v: 1, type: 'selectRoot', rootId: 'root:b' });
  assert.equal(select.querySelectorAll('b').length, 0);
  assert.ok(!sent.some(message => Object.hasOwn(message, 'path')));
});

test('Webview ignores obsolete snapshots and restores only matching-root saved preferences', t => {
  const { controller, host, stored, sent } = wrapper(t, { version: 1, rootId: 'root:a', view: { version: 1, query: 'review', filter: 'skill', selected: null, view: 'overview', inspectorTab: 'details', locale: 'en' } });
  host({ v: 1, type: 'snapshot', generation: 10, project: structuredClone(project), root: { id: 'root:a', label: 'A' }, autoRefresh: true });
  assert.equal(controller.app.captureViewState().query, 'review');
  host({ v: 1, type: 'snapshot', generation: 9, project: { ...structuredClone(project), meta: { name: 'Obsolete' } }, root: { id: 'root:a', label: 'A' }, autoRefresh: true });
  assert.equal(document.querySelector('.project-name').textContent, 'Workspace');
  host({ v: 1, type: 'snapshot', generation: 11, project: structuredClone(project), root: { id: 'root:b', label: 'B' }, autoRefresh: true });
  assert.equal(controller.app.captureViewState().query, '');
  controller.app.restoreSelection('tool:old'); controller.dispose();
  assert.equal(stored.at(-1).rootId, 'root:b');
  assert.ok(!JSON.stringify(stored).includes('private source marker'));
  assert.ok(sent.some(message => message.type === 'viewState' && message.rootId === 'root:b'));
});

test('Webview keeps a valid empty workspace and distinguishes errors from cancelled refresh', t => {
  const { root, host } = wrapper(t);
  host({ v: 1, type: 'roots', roots: [], locale: 'en', autoRefresh: true });
  assert.match(root.querySelector('.host-empty').textContent, /folder|workspace/i);
  host({ v: 1, type: 'snapshot', generation: 1, project: { meta: { name: 'Empty folder' }, nodes: [], edges: [], files: {} }, root: { id: 'root:a', label: 'A' }, autoRefresh: true });
  assert.equal(root.querySelector('.project-name').textContent, 'Empty folder');
  assert.match(root.querySelector('.canvas-message').textContent, /No|无/);
  host({ v: 1, type: 'status', state: 'error', message: 'Cannot read folder', hasSnapshot: true });
  assert.match(root.querySelector('.error-message').textContent, /Cannot read folder/);
  host({ v: 1, type: 'status', state: 'scanning', message: 'Reading files', hasSnapshot: true });
  root.querySelector('[data-host-action="cancel"]').click();
  host({ v: 1, type: 'status', state: 'idle', message: 'Cancelled', hasSnapshot: true });
  assert.equal(root.querySelector('.project-name').textContent, 'Empty folder');
  assert.equal(root.querySelector('[data-host-action="cancel"]').hidden, true);
});
