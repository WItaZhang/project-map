import { build } from 'esbuild';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = path.join(root, 'dist');
const common = {
  absWorkingDir: root, bundle: true, minify: true, sourcemap: false,
  metafile: true, legalComments: 'linked', logLevel: 'warning',
};

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await mkdir(path.join(root, 'artifacts'), { recursive: true });
const builds = await Promise.all([
  build({ ...common, entryPoints: ['src/extension.ts'], outfile: 'dist/extension.cjs', platform: 'node', format: 'cjs', target: 'node22', external: ['vscode'] }),
  build({ ...common, entryPoints: ['src/analyzer-worker.ts'], outfile: 'dist/analyzer-worker.cjs', platform: 'node', format: 'cjs', target: 'node22' }),
  build({ ...common, stdin: { contents: "import './vendor/project-map/style.css'; import './vendor/project-map/enhance-ui.css'; import './webview/theme.css'; import './webview/main.js';", resolveDir: root, sourcefile: 'webview-entry.js' }, outfile: 'dist/webview.js', platform: 'browser', format: 'iife', target: 'es2022' }),
]);

// Derive attribution from bundled inputs, including transitive dependencies.
// Build tools and VS Code's external host API are not shipped in the VSIX.
const packages = new Map();
for (const result of builds) for (const input of Object.keys(result.metafile.inputs)) {
  const normalized = `/${input.replaceAll('\\', '/')}`;
  const marker = '/node_modules/';
  const at = normalized.lastIndexOf(marker);
  if (at < 0) continue;
  const parts = normalized.slice(at + marker.length).split('/');
  const length = parts[0].startsWith('@') ? 2 : 1;
  const name = parts.slice(0, length).join('/');
  const relative = normalized.slice(1, at + marker.length) + name;
  const directory = path.resolve(root, relative);
  packages.set(directory, JSON.parse(await readFile(path.join(directory, 'package.json'), 'utf8')));
}
const notices = ['Third-party software included in Project Map\n\nThis file contains the licenses for dependencies bundled into this extension.'];
for (const [directory, pkg] of [...packages].sort((a, b) => a[1].name.localeCompare(b[1].name))) {
  const candidates = (await readdir(directory)).filter(name => /^(licen[cs]e|copying)(?:[.-].*)?$/i.test(name)).sort();
  if (!candidates.length) throw new Error(`No bundled license found for ${pkg.name}@${pkg.version}`);
  const texts = await Promise.all(candidates.map(name => readFile(path.join(directory, name), 'utf8')));
  notices.push(`${pkg.name}@${pkg.version}\nDeclared license: ${pkg.license || 'see text below'}\n\n${texts.join('\n\n')}`);
}
await writeFile(path.join(output, 'THIRD_PARTY_NOTICES.txt'), `${notices.join('\n\n' + '='.repeat(72) + '\n\n')}\n`);
const outputs = builds.flatMap(result => Object.entries(result.metafile.outputs).map(([file, info]) => ({ file, bytes: info.bytes })));
console.log(JSON.stringify({ outputs, bundledPackages: [...packages.values()].map(pkg => `${pkg.name}@${pkg.version}`).sort() }, null, 2));
