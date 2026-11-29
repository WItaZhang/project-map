import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync, strFromU8 } from 'fflate';

const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
const errors = [];
const requireCondition = (condition, message) => { if (!condition) errors.push(message); };
const preRelease = process.env.PRE_RELEASE;
requireCondition(preRelease === undefined || preRelease === 'true' || preRelease === 'false', 'PRE_RELEASE must be exactly true or false when set.');

function decodeXmlAttribute(value) {
  if (value.includes('<')) throw new Error('Malformed XML attribute.');
  return value.replace(/[\t\r\n]/g, ' ').replace(/&(?:#x([\da-fA-F]+)|#(\d+)|(amp|lt|gt|quot|apos));|&/g, (_, hex, decimal, named) => {
    if (named) return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[named];
    if (hex === undefined && decimal === undefined) throw new Error('Invalid XML entity in an attribute.');
    const code = Number.parseInt(hex ?? decimal, hex === undefined ? 10 : 16);
    if (![9, 10, 13].includes(code) && !(code >= 0x20 && code <= 0xd7ff) && !(code >= 0xe000 && code <= 0xfffd) && !(code >= 0x10000 && code <= 0x10ffff)) throw new Error('Invalid XML character reference.');
    return String.fromCodePoint(code);
  });
}

// Inspect the self-closing Property elements emitted by vsce without treating
// comments, CDATA or quoted attribute contents as additional properties.
function preReleasePropertyValues(xml) {
  const values = [];
  let cursor = 0;
  while (cursor < xml.length) {
    const start = xml.indexOf('<', cursor);
    if (start < 0) break;
    const skipped = [['<!--', '-->'], ['<![CDATA[', ']]>'], ['<?', '?>']].find(([opening]) => xml.startsWith(opening, start));
    if (skipped) {
      const end = xml.indexOf(skipped[1], start + skipped[0].length);
      if (end < 0) throw new Error('Unterminated XML comment, CDATA or processing instruction.');
      cursor = end + skipped[1].length;
      continue;
    }
    if (xml.startsWith('<!', start)) throw new Error('Unsupported XML declaration.');
    let end = start + 1, quote;
    for (; end < xml.length; end++) {
      const character = xml[end];
      if (character === '<') throw new Error('Malformed XML element or attribute.');
      if (quote) { if (character === quote) quote = undefined; }
      else if (character === '"' || character === "'") quote = character;
      else if (character === '>') break;
    }
    if (end === xml.length || quote) throw new Error('Unterminated XML element or attribute.');
    const tag = xml.slice(start, end + 1);
    cursor = end + 1;
    if (!/^<\/?(?:[A-Za-z_][\w.-]*:)?Property(?=[\s/>])/.test(tag)) continue;
    const element = /^<(?:[A-Za-z_][\w.-]*:)?Property([\s\S]*?)\/>$/.exec(tag);
    if (!element) throw new Error('Property elements must be self-closing.');
    const attributes = new Map();
    const attribute = /\s+([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/y;
    let offset = 0;
    while (element[1].slice(offset).trim()) {
      attribute.lastIndex = offset;
      const match = attribute.exec(element[1]);
      if (!match || attributes.has(match[1])) throw new Error('Malformed or duplicate Property attribute.');
      attributes.set(match[1], decodeXmlAttribute(match[2] ?? match[3]));
      offset = attribute.lastIndex;
    }
    if (attributes.size !== 2 || !attributes.has('Id') || !attributes.has('Value')) throw new Error('Property elements require exactly one Id and Value.');
    if (attributes.get('Id') === 'Microsoft.VisualStudio.Code.PreRelease') values.push(attributes.get('Value'));
  }
  return values;
}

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

for (const file of ['README.md', 'CHANGELOG.md', 'PRIVACY.md', 'LICENSE', 'dist/extension.cjs', 'dist/analyzer-worker.cjs', 'dist/webview.js', 'dist/webview.css', 'dist/THIRD_PARTY_NOTICES.txt', 'resources/icon.png', 'resources/activity-bar.svg']) {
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
      const allowed = /^(?:\[content_types\]\.xml|extension\.vsixmanifest|extension\/(?:package\.json|readme\.md|changelog\.md|privacy\.md|license(?:\.txt)?|resources\/(?:icon\.png|activity-bar\.svg)|dist\/(?:extension\.cjs|analyzer-worker\.cjs|webview\.js|webview\.css|third_party_notices\.txt)(?:\.legal\.txt)?))$/i;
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
      for (const name of ['extension/dist/extension.cjs', 'extension/dist/analyzer-worker.cjs', 'extension/dist/webview.js', 'extension/dist/webview.css', 'extension/dist/THIRD_PARTY_NOTICES.txt', 'extension/resources/icon.png', 'extension/resources/activity-bar.svg']) requireCondition(!!files[name]?.length, `The VSIX is missing ${name}.`);
      const normalized = new Map(Object.entries(files).map(([name, content]) => [name.toLowerCase(), content]));
      for (const name of ['extension.vsixmanifest', '[content_types].xml', 'extension/readme.md', 'extension/changelog.md', 'extension/privacy.md']) requireCondition(!!normalized.get(name)?.length, `The VSIX is missing ${name}.`);
      requireCondition(!!(normalized.get('extension/license.txt')?.length || normalized.get('extension/license')?.length), 'The VSIX is missing its project license.');
      if (preRelease === 'true' || preRelease === 'false') {
        try {
          const values = preReleasePropertyValues(strFromU8(normalized.get('extension.vsixmanifest') || new Uint8Array()));
          requireCondition(preRelease === 'true' ? values.length === 1 && values[0] === 'true' : values.length === 0,
            preRelease === 'true' ? 'PRE_RELEASE=true requires exactly one Microsoft.VisualStudio.Code.PreRelease property with Value="true".' : 'PRE_RELEASE=false requires the VSIX to contain no Microsoft.VisualStudio.Code.PreRelease property.');
        } catch (error) { errors.push(`PRE_RELEASE channel validation failed: ${error.message}`); }
      }
    }
  } catch (error) { errors.push(`VSIX validation failed: ${error.message}`); }
}
if (errors.length) {
  console.error(`${local ? 'Local package validation failed' : 'Release blocked'}:\n${errors.map(message => `- ${message}`).join('\n')}`);
  process.exitCode = 1;
} else if (local) console.log(`Local package checks passed for ${manifest.publisher}.${manifest.name}@${manifest.version} (${packagePath}). This does not authorize publication; the release identity gate was not run.`);
else console.log(`Release checks passed for ${manifest.publisher}.${manifest.name}@${manifest.version}${packagePath ? ` (${packagePath})` : ''}. No publication was performed.`);
