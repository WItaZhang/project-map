import test from 'node:test';
import assert from 'node:assert/strict';
import { scanWorkspace, shouldIncludePath } from '../src/scanner.ts';
import { LIMITS } from '../vendor/project-map/importer.js';

const FILE = 1, DIRECTORY = 2, SYMLINK = 64;
const encode = value => new TextEncoder().encode(value);

function workspace(entries = {}) {
  const root = { scheme: 'vscode-remote', authority: 'ssh-remote+example', path: '/workspace with spaces', marker: 'opaque URI' };
  const records = new Map([['', { type: DIRECTORY }]]);
  for (const [path, entry] of Object.entries(entries)) {
    const parts = path.split('/');
    for (let index = 1; index < parts.length; index++) records.set(parts.slice(0, index).join('/'), { type: DIRECTORY });
    records.set(path, typeof entry === 'string' ? { type: FILE, bytes: encode(entry) } : { type: FILE, ...entry });
  }
  const calls = { joins: [], directories: [], stats: [], reads: [], activeReads: 0, maxActiveReads: 0, activeStats: 0, maxActiveStats: 0 };
  const relative = uri => uri.path === root.path ? '' : uri.path.slice(root.path.length + 1);
  const reader = {
    join(parent, name) {
      calls.joins.push(name);
      return { ...parent, path: `${parent.path}/${name}` };
    },
    async readDirectory(uri) {
      const path = relative(uri);
      calls.directories.push(path);
      const record = records.get(path);
      if (record?.directoryError) throw new Error('Access denied');
      if (record?.directoryEntries) return record.directoryEntries;
      const prefix = path ? path + '/' : '';
      return [...records.entries()].filter(([key]) => key.startsWith(prefix) && key !== path && !key.slice(prefix.length).includes('/'))
        .map(([key, value]) => [key.slice(prefix.length), value.listedType ?? value.type]);
    },
    async stat(uri) {
      const path = relative(uri);
      calls.stats.push(path);
      calls.activeStats++; calls.maxActiveStats = Math.max(calls.maxActiveStats, calls.activeStats);
      try {
        await reader.beforeStat?.(path);
        const record = records.get(path);
        if (!record || record.statError) throw new Error('Unavailable stat');
        return { type: record.type, size: record.declaredSize ?? record.bytes?.byteLength ?? 0 };
      } finally { calls.activeStats--; }
    },
    async readFile(uri) {
      const path = relative(uri);
      calls.reads.push(path);
      calls.activeReads++; calls.maxActiveReads = Math.max(calls.maxActiveReads, calls.activeReads);
      try {
        await reader.beforeRead?.(path);
        const record = records.get(path);
        if (!record || record.readError) throw new Error('Read denied');
        return record.bytes ?? new Uint8Array();
      } finally { calls.activeReads--; }
    },
  };
  return { root, reader, calls, records };
}

test('scanner keeps Unicode relative paths and opaque provider URIs without reading local disk', async () => {
  const input = workspace({ '.claude/skills/审查/SKILL.md': '---\nname: 审查\n---\n', 'src/a file.py': 'é中' });
  const progress = [];
  const result = await scanWorkspace(input.reader, input.root, { onProgress: event => progress.push(event) });
  assert.deepEqual(new Set(result.files.map(file => file.path)), new Set(['.claude/skills/审查/SKILL.md', 'src/a file.py']));
  assert.equal(result.files.find(file => file.path === 'src/a file.py').text, 'é中');
  const uri = result.index.get('src/a file.py');
  assert.equal(uri.scheme, 'vscode-remote');
  assert.equal(uri.authority, input.root.authority);
  assert.equal(uri.path, '/workspace with spaces/src/a file.py');
  assert.equal(uri.marker, 'opaque URI');
  assert.equal(result.stats.filesRead, 2);
  assert.equal(result.stats.totalBytes, result.files.reduce((sum, file) => sum + encode(file.text).byteLength, 0));
  assert.equal(result.stats.partial, false);
  assert.ok(progress.length > 0);
  assert.ok(progress.every(event => typeof event.phase === 'string' && Number.isFinite(event.done)));
});

test('privacy/dependency exclusions are case-insensitive and pruned before directory or content reads', async () => {
  const input = workspace({
    'src/server.py': 'pass', '.ENV.json': 'secret', 'Credentials.JSON': 'secret', 'SECRETS.json': 'secret',
    'Profile.JSON': 'secret', '.Git/config.json': 'secret', 'NODE_MODULES/secret.ts': 'secret',
    '.VENV/secret.py': 'secret', 'Data/private.json': 'secret', 'src/.env.production.json': 'secret',
    'package-lock.json': '{}', 'photo.png': { bytes: encode('binary') },
  });
  const result = await scanWorkspace(input.reader, input.root);
  assert.deepEqual(result.files.map(file => file.path), ['src/server.py']);
  assert.deepEqual(input.calls.reads, ['src/server.py']);
  for (const path of ['.Git', 'NODE_MODULES', '.VENV', 'Data']) assert.ok(!input.calls.directories.includes(path), path);
  assert.ok(result.stats.skippedFiles >= 1);
  assert.equal(result.stats.partial, false);
});

test('path eligibility rejects traversals, control characters and unsafe roots while preserving supported metadata', () => {
  for (const path of ['../secret.py', '/etc/settings.json', 'C:\\secret.json', 'folder/../secret.py', 'file\u0000.py', '.ENV.json', 'node_modules/x.ts']) {
    assert.equal(shouldIncludePath(path), false, path);
  }
  for (const path of ['.claude/skills/a/SKILL.md', '.mcp.json', '.codex/config.toml', 'src/模块.ts', 'src/server.py']) {
    assert.equal(shouldIncludePath(path), true, path);
  }
});

test('symlink files and directories are never read, including a type change after listing', async () => {
  const input = workspace({
    'safe.py': 'pass',
    'link.py': { type: FILE | SYMLINK, bytes: encode('outside') },
    'changed.py': { listedType: FILE, type: FILE | SYMLINK, bytes: encode('outside') },
    'linked': { type: DIRECTORY | SYMLINK, directoryEntries: [['outside.py', FILE]] },
    'changed-dir': { listedType: DIRECTORY, type: DIRECTORY | SYMLINK, directoryEntries: [['outside.py', FILE]] },
  });
  const result = await scanWorkspace(input.reader, input.root);
  assert.deepEqual(result.files.map(file => file.path), ['safe.py']);
  assert.deepEqual(input.calls.reads, ['safe.py']);
  assert.ok(!input.calls.directories.includes('linked'));
  assert.ok(!input.calls.directories.includes('changed-dir'));
});

test('invalid provider entry names cannot be joined into a URI or escape the root', async () => {
  const input = workspace({ 'safe.py': 'pass' });
  const invalid = ['..', '.', '../outside.py', '/outside.py', 'folder/file.py', 'folder\\file.py', 'C:outside.py', 'bad\nname.py', 'bad\u0000.py', ''];
  input.records.get('').directoryEntries = [['safe.py', FILE], ...invalid.map(name => [name, FILE])];
  const result = await scanWorkspace(input.reader, input.root);
  assert.deepEqual(result.files.map(file => file.path), ['safe.py']);
  assert.ok(input.calls.joins.every(name => !invalid.includes(name)));
  assert.equal(result.index.size, 1);
});

test('unsupported stat types, invalid sizes and oversized declared files are excluded before readFile', async () => {
  const input = workspace({
    'good.py': { bytes: encode('ok'), listedType: 0 },
    'large.py': { bytes: encode('x'), declaredSize: LIMITS.fileBytes + 1 },
    'negative.py': { bytes: encode('x'), declaredSize: -1 },
    'infinite.py': { bytes: encode('x'), declaredSize: Infinity },
    'unknown.py': { type: 0, bytes: encode('x') },
  });
  const result = await scanWorkspace(input.reader, input.root);
  assert.deepEqual(result.files.map(file => file.path), ['good.py']);
  assert.deepEqual(input.calls.reads, ['good.py']);
});

test('actual bytes are checked after stat and invalid UTF-8 or NUL sources never enter the snapshot', async () => {
  const input = workspace({
    'good.py': { bytes: Uint8Array.from([239, 187, 191, ...encode('print("ok")')]) },
    'grew.py': { bytes: new Uint8Array(LIMITS.fileBytes + 1).fill(65), declaredSize: 1 },
    'invalid.py': { bytes: Uint8Array.from([0xc3, 0x28]) },
    'binary.py': { bytes: Uint8Array.from([65, 0, 66]) },
  });
  const result = await scanWorkspace(input.reader, input.root);
  assert.deepEqual(result.files, [{ path: 'good.py', text: 'print("ok")' }]);
  assert.deepEqual([...result.index.keys()], ['good.py']);
  assert.ok(result.stats.totalBytes <= LIMITS.totalBytes);
  assert.ok(result.stats.skippedFiles >= 3);
});

test('actual total byte budget stops additional reads even when declared sizes under-report every file', async () => {
  const large = new Uint8Array(LIMITS.fileBytes).fill(65);
  const entries = Object.fromEntries(Array.from({ length: 23 }, (_, index) => [`source-${String(index).padStart(2, '0')}.py`, { bytes: large, declaredSize: 1 }]));
  const input = workspace(entries);
  const result = await scanWorkspace(input.reader, input.root);
  assert.equal(result.files.length, 20);
  assert.equal(result.stats.totalBytes, LIMITS.totalBytes);
  assert.ok(input.calls.reads.length <= 20, 'do not read files when no byte budget remains');
  assert.equal(result.stats.partial, true);
  assert.ok(result.stats.deferredFiles >= 3);
});

test('selection prioritizes a late-discovered Skill before reading a 2001-file workspace', async () => {
  const entries = Object.fromEntries(Array.from({ length: 2000 }, (_, index) => [`src/module-${String(index).padStart(4, '0')}.py`, 'pass']));
  entries['zz/skills/important/SKILL.md'] = '---\nname: important\n---\n';
  const input = workspace(entries);
  const result = await scanWorkspace(input.reader, input.root);
  assert.equal(result.files.length, 2000);
  assert.ok(result.files.some(file => file.path === 'zz/skills/important/SKILL.md'));
  assert.ok(input.calls.reads.includes('zz/skills/important/SKILL.md'));
  assert.equal(input.calls.reads.length, 2000);
  assert.equal(result.stats.partial, true);
  assert.equal(result.stats.deferredFiles, 1);
  assert.equal(result.stats.deferredPaths.length, 1);
  assert.ok(!input.calls.reads.includes(result.stats.deferredPaths[0]));
});

test('unreadable directories, stat failures and read failures preserve usable files and report incomplete analysis', async () => {
  const input = workspace({
    'good.py': 'pass', 'unreadable.py': { readError: true, declaredSize: 4 },
    'gone.py': { statError: true }, 'blocked': { type: DIRECTORY, directoryError: true },
  });
  const result = await scanWorkspace(input.reader, input.root);
  assert.deepEqual(result.files.map(file => file.path), ['good.py']);
  assert.equal(result.stats.readErrors, 3);
  assert.equal(result.stats.partial, true);
  assert.ok(result.notes.length > 0);
  assert.ok(!result.notes.join('\n').includes(input.root.path), 'diagnostics use relative locations');
});

test('cancellation before a scan performs no filesystem operations', async () => {
  const input = workspace({ 'good.py': 'pass' });
  const controller = new AbortController(); controller.abort();
  await assert.rejects(scanWorkspace(input.reader, input.root, { signal: controller.signal }), { name: 'AbortError' });
  assert.equal(input.calls.directories.length + input.calls.stats.length + input.calls.reads.length, 0);
});

test('cancellation during a read rejects rather than returning a stale partial snapshot', async () => {
  const input = workspace({ 'first.py': 'pass', 'second.py': 'pass' });
  const controller = new AbortController();
  input.reader.beforeRead = async () => controller.abort();
  await assert.rejects(scanWorkspace(input.reader, input.root, { signal: controller.signal }), { name: 'AbortError' });
});

test('custom relative exclusions prune full directories and match files without excluding similarly named siblings', async () => {
  const input = workspace({
    'generated/a.py': 'pass', 'src/private/token.py': 'pass', 'src/private-copy/useful.py': 'pass',
    'src/skip.py': 'pass', 'src/keep.py': 'pass', 'src/skip.py-more.py': 'pass',
  });
  const result = await scanWorkspace(input.reader, input.root, { exclude: ['generated/', './src/private', 'src/skip.py', '../invalid'] });
  assert.deepEqual(new Set(result.files.map(file => file.path)), new Set(['src/private-copy/useful.py', 'src/keep.py', 'src/skip.py-more.py']));
  assert.ok(!input.calls.directories.includes('generated'));
  assert.ok(!input.calls.directories.includes('src/private'));
  assert.ok(!input.calls.reads.includes('src/skip.py'));
});

test('directory traversal stops at 40 levels and reports the missing deeper subtree', async () => {
  const at40 = Array(40).fill('nested').join('/');
  const at41 = `${at40}/nested`;
  const input = workspace({ [`${at40}/accepted.py`]: 'pass', [`${at41}/too-deep.py`]: 'pass' });
  const result = await scanWorkspace(input.reader, input.root);
  assert.ok(result.files.some(file => file.path === `${at40}/accepted.py`));
  assert.ok(!result.files.some(file => file.path === `${at41}/too-deep.py`));
  assert.ok(!input.calls.directories.includes(at41));
  assert.equal(result.stats.partial, true);
  assert.equal(result.stats.truncatedEntries, true);
});

test('directory entry budget prevents traversal of more than 50000 entries', async () => {
  const input = workspace();
  input.records.get('').directoryEntries = Array.from({ length: 50002 }, (_, index) => [`entry-${index}.bin`, FILE]);
  const result = await scanWorkspace(input.reader, input.root);
  assert.equal(result.stats.truncatedEntries, true);
  assert.equal(result.stats.partial, true);
  assert.equal(input.calls.reads.length, 0);
  assert.ok(input.calls.joins.length <= 50000);
});

test('large scans use bounded metadata and content concurrency', async () => {
  const input = workspace(Object.fromEntries(Array.from({ length: 32 }, (_, index) => [`file-${index}.py`, 'pass'])));
  const delay = () => new Promise(resolve => setTimeout(resolve, 1));
  input.reader.beforeStat = delay; input.reader.beforeRead = delay;
  const result = await scanWorkspace(input.reader, input.root);
  assert.equal(result.files.length, 32);
  assert.ok(input.calls.maxActiveReads <= 8, `active reads: ${input.calls.maxActiveReads}`);
  assert.ok(input.calls.maxActiveStats <= 8, `active stats: ${input.calls.maxActiveStats}`);
});
