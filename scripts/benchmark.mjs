// Read-only corpus evaluation. Never import or execute anything from the target.
import { readdir, lstat, readFile } from 'node:fs/promises';
import { resolve, join, relative, basename } from 'node:path';
import { execFileSync } from 'node:child_process';
import { analyzeProject } from '../src/analyze.js';
import { importFolder, isAcceptedPath, LIMITS } from '../src/importer.js';

const [input, label, expectedCommit] = process.argv.slice(2);
if (!input) {
  console.error('Usage: npm run benchmark -- /path/to/repository [label] [expected-commit]');
  process.exit(2);
}
const root = resolve(input);
let sha = null;
try { sha = execFileSync('git', ['--no-optional-locks', '-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { /* Plain folders are supported. */ }
if (expectedCommit && sha !== expectedCommit) throw new Error(`Commit mismatch: expected ${expectedCommit}, found ${sha}`);
const entries = [];
let visited = 0;
async function walk(dir) {
  for (const name of await readdir(dir)) {
    const path = join(dir, name), rel = relative(root, path).replaceAll('\\', '/');
    const stat = await lstat(path);
    if (stat.isSymbolicLink()) continue;
    if (stat.isDirectory()) {
      if (isAcceptedPath(`${rel}/source.py`)) await walk(path);
    } else if (isAcceptedPath(rel) && stat.size <= LIMITS.fileBytes) {
      if (++visited > LIMITS.entries) throw new Error('More than 50,000 source candidates. Choose a smaller directory.');
      entries.push({ name, webkitRelativePath: `project/${rel}`, size: stat.size, arrayBuffer: () => readFile(path) });
    }
  }
}
await walk(root);
const imported = await importFolder(entries, { allowPartial: true });
const project = analyzeProject(imported.files, { name: label || basename(root) });
const linked = new Set(project.edges.flatMap(edge => [edge.from, edge.to]));
const tally = (items, key) => items.reduce((result, item) => (result[item[key]] = (result[item[key]] || 0) + 1, result), {});
console.log(JSON.stringify({
  label: project.meta.name, sha, counts: project.meta.counts,
  importedFiles: imported.files.length, textBytes: imported.stats.textBytes,
  partial: !!imported.stats.partial, deferredFiles: imported.stats.deferredFiles || 0,
  edgesByType: tally(project.edges, 'type'),
  isolatedByKind: tally(project.nodes.filter(node => !linked.has(node.id)), 'kind'),
  parseErrors: project.meta.stats.parseErrors, analyzeMs: project.meta.stats.scanMs,
}, null, 2));
