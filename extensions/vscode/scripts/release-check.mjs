import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync, strFromU8 } from 'fflate';

const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
const errors = [];
const requireCondition = (condition, message) => { if (!condition) errors.push(message); };
const args = process.argv.slice(2);
const local = args.includes('--local');
const paths = args.filter(arg => !arg.startsWith('--'));
const packagePath = paths[0];
for (const arg of args.filter(arg => arg.startsWith('--'))) requireCondition(arg === '--local', `Unknown option: ${arg}`);
requireCondition(paths.length <= 1, 'Pass only one VSIX path.');
if (local) {
  requireCondition(!!packagePath, '--local requires a VSIX path to inspect.');
  requireCondition(!process.env.RELEASE_PUBLISHER, '--local cannot be used in a publisher-confirmed release.');
}
requireCondition(/^[a-zA-Z0-9][a-zA-Z0-9-]*$/.test(manifest.publisher || ''), 'Set a valid Marketplace publisher ID.');
if (!local) requireCondition(!['project-map-local', 'publisher', 'example', 'your-publisher'].includes(manifest.publisher), 'The local candidate identity cannot be published. Confirm the account owner and replace publisher first.');
requireCondition(/^\d+\.\d+\.\d+$/.test(manifest.version || ''), 'The Marketplace version must be major.minor.patch.');
requireCondition(!manifest.enabledApiProposals?.length, 'The public package must not require proposed VS Code APIs.');
if (process.env.RELEASE_PUBLISHER) requireCondition(process.env.RELEASE_PUBLISHER === manifest.publisher, 'The confirmed publisher does not match package.json.');
if (!local && process.env.GITHUB_ACTIONS === 'true') requireCondition(!!process.env.RELEASE_PUBLISHER, 'The release workflow must explicitly confirm RELEASE_PUBLISHER.');

for (const file of ['README.md', 'CHANGELOG.md', 'PRIVACY.md', 'LICENSE', 'dist/extension.cjs', 'dist/analyzer-worker.cjs', 'dist/webview.js', 'dist/webview.css', 'dist/THIRD_PARTY_NOTICES.txt', 'resources/icon.png']) {
  try { requireCondition((await stat(path.join(root, file))).size > 0, `${file} is empty.`); }
  catch { errors.push(`${file} is missing. Run the build and complete the release assets.`); }
}
try {
  const png = await readFile(path.join(root, manifest.icon));
  requireCondition(png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), 'The extension icon must be a PNG.');
  requireCondition(png.length >= 24 && png.readUInt32BE(16) >= 128 && png.readUInt32BE(20) >= 128, 'The extension icon must be at least 128 × 128.');
} catch { errors.push('The extension icon could not be validated.'); }

if (packagePath) {
  try {
    const data = await readFile(path.resolve(packagePath));
    requireCondition(data.length <= 20 * 1024 * 1024, 'The VSIX exceeds the 20 MiB release budget.');
    if (data.length <= 20 * 1024 * 1024) {
      const allowed = /^(?:\[content_types\]\.xml|extension\.vsixmanifest|extension\/(?:package\.json|readme\.md|changelog\.md|privacy\.md|license(?:\.txt)?|resources\/icon\.png|dist\/(?:extension\.cjs|analyzer-worker\.cjs|webview\.js|webview\.css|third_party_notices\.txt)(?:\.legal\.txt)?))$/i;
      const names = new Set();
      let expandedBytes = 0;
      const files = unzipSync(data, { filter(file) {
        if (!allowed.test(file.name)) throw new Error(`Unexpected packaged file: ${file.name}`);
        const key = file.name.toLowerCase();
        if (names.has(key)) throw new Error(`Duplicate packaged file: ${file.name}`);
        names.add(key);
        expandedBytes += file.originalSize;
        if (names.size > 64 || expandedBytes > 40 * 1024 * 1024 || file.originalSize > 10 * 1024 * 1024) throw new Error('The VSIX exceeds the expanded release budget.');
        return true;
      } });
      const packaged = JSON.parse(strFromU8(files['extension/package.json'] || new Uint8Array()));
      for (const key of ['name', 'version', 'publisher']) requireCondition(packaged[key] === manifest[key], `Packaged ${key} differs from package.json.`);
      for (const name of ['extension/dist/extension.cjs', 'extension/dist/analyzer-worker.cjs', 'extension/dist/webview.js', 'extension/dist/webview.css', 'extension/dist/THIRD_PARTY_NOTICES.txt', 'extension/resources/icon.png']) requireCondition(!!files[name]?.length, `The VSIX is missing ${name}.`);
      const normalized = new Map(Object.entries(files).map(([name, content]) => [name.toLowerCase(), content]));
      for (const name of ['extension.vsixmanifest', '[content_types].xml', 'extension/readme.md', 'extension/changelog.md', 'extension/privacy.md']) requireCondition(!!normalized.get(name)?.length, `The VSIX is missing ${name}.`);
      requireCondition(!!(normalized.get('extension/license.txt')?.length || normalized.get('extension/license')?.length), 'The VSIX is missing its project license.');
    }
  } catch (error) { errors.push(`VSIX validation failed: ${error.message}`); }
}
if (errors.length) {
  console.error(`${local ? 'Local package validation failed' : 'Release blocked'}:\n${errors.map(message => `- ${message}`).join('\n')}`);
  process.exitCode = 1;
} else if (local) console.log(`Local package checks passed for ${manifest.publisher}.${manifest.name}@${manifest.version} (${packagePath}). This does not authorize publication; the release identity gate was not run.`);
else console.log(`Release checks passed for ${manifest.publisher}.${manifest.name}@${manifest.version}${packagePath ? ` (${packagePath})` : ''}. No publication was performed.`);
