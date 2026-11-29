import { LIMITS, isAcceptedPath, normalizePath, selectFiles } from '../vendor/project-map/importer.js';
import type { ScanOptions, ScanResult, WorkspaceReader } from './types.ts';

const FILE = 1, DIRECTORY = 2, SYMLINK = 64;
const MAX_DEPTH = 40;
const MAX_NOTES = 100;
const PRIVATE_DIRECTORIES = new Set(['.ssh', '.aws', '.azure', '.gnupg', '.kube', '__macosx']);
const decoder = new TextDecoder('utf-8', { fatal: true });

function validName(name: unknown): name is string {
  return typeof name === 'string' && name.length > 0 && name !== '.' && name !== '..'
    && !/[\\/:\x00-\x1f\x7f]/.test(name);
}

function validRelativePath(path: unknown): path is string {
  return typeof path === 'string' && path.length > 0 && path.length <= 1024
    && path.split('/').every(validName);
}

function canTraverse(path: string): boolean {
  if (!validRelativePath(path)) return false;
  const lower = path.toLowerCase();
  if (lower.split('/').some(part => PRIVATE_DIRECTORIES.has(part) || part.startsWith('.env'))) return false;
  // Use the shared importer's directory policy even though directories have no
  // source extension. Lowercasing here strengthens its case-sensitive exclusions.
  return isAcceptedPath(`${lower}/project-map-path-check.py`);
}

export function shouldIncludePath(path: string): boolean {
  return validRelativePath(path) && canTraverse(path) && isAcceptedPath(path.toLowerCase());
}

/** Shared literal path-prefix rules for scanning and filesystem notifications. */
export function createPathExclusionMatcher(values: readonly string[] = [], onInvalid?: () => void): (path: string) => boolean {
  const exclusions = new Set<string>();
  for (const value of values) {
    try {
      const path = normalizePath(value);
      if (validRelativePath(path)) exclusions.add(path);
      else onInvalid?.();
    } catch { onInvalid?.(); }
  }
  return path => {
    let normalized: string;
    try { normalized = normalizePath(path); } catch { return false; }
    for (const excluded of exclusions) {
      if (normalized === excluded || normalized.startsWith(excluded + '/')) return true;
    }
    return false;
  };
}

function abortIfNeeded(signal?: AbortSignal): void {
  if (signal?.aborted) throw new DOMException('Workspace scan cancelled.', 'AbortError');
}

function wasAborted(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError';
}

/** Reads one provider-owned workspace root. Source contents are never executed. */
export async function scanWorkspace<U>(reader: WorkspaceReader<U>, root: U, options: ScanOptions = {}): Promise<ScanResult<U>> {
  const { signal, onProgress } = options;
  const result: ScanResult<U> = {
    files: [], index: new Map(), notes: [],
    stats: { filesRead: 0, skippedFiles: 0, totalBytes: 0, readErrors: 0, partial: false, deferredFiles: 0, deferredPaths: [], truncatedEntries: false },
  };
  const candidates: { path: string; size: number; uri: U }[] = [];
  const visited = new Set<string>();
  const deferred = new Set<string>();
  let entriesSeen = 0, stopped = false, omittedNotes = 0;

  const note = (message: string) => {
    if (result.notes.length < MAX_NOTES) result.notes.push(message);
    else omittedNotes++;
  };
  const isExcluded = createPathExclusionMatcher(options.exclude, () => note('An invalid exclusion was ignored; use a workspace-relative file or directory.'));
  const skip = () => { result.stats.skippedFiles++; };
  const defer = (path: string) => { deferred.add(path); result.stats.partial = true; };
  const readError = (path: string, operation: string, error: unknown) => {
    abortIfNeeded(signal);
    if (wasAborted(error)) throw error;
    result.stats.readErrors++; result.stats.partial = true;
    note(`Could not ${operation} ${path || 'the workspace root'}.`);
  };
  const truncated = (message: string) => {
    result.stats.truncatedEntries = true; result.stats.partial = true;
    note(message);
  };

  async function walk(directory: U, path: string, depth: number): Promise<void> {
    abortIfNeeded(signal);
    let children: [string, number][];
    try {
      children = await reader.readDirectory(directory);
      abortIfNeeded(signal);
    } catch (error) { readError(path, 'read directory', error); return; }
    for (const [name, listedType] of children) {
      abortIfNeeded(signal);
      if (stopped) return;
      if (entriesSeen >= LIMITS.entries) {
        stopped = true;
        truncated(`The workspace entry limit (${LIMITS.entries.toLocaleString('en-US')}) was reached; some paths were not inspected.`);
        return;
      }
      entriesSeen++;
      if (!validName(name)) { skip(); result.stats.partial = true; continue; }
      const childPath = path ? `${path}/${name}` : name;
      if (!validRelativePath(childPath)) { skip(); result.stats.partial = true; continue; }
      if (visited.has(childPath)) { skip(); continue; }
      visited.add(childPath);
      if ((listedType & SYMLINK) !== 0 || isExcluded(childPath) || !canTraverse(childPath)) { skip(); continue; }
      const listedDirectory = (listedType & DIRECTORY) !== 0;
      if (!listedDirectory && listedType !== 0 && !shouldIncludePath(childPath)) { skip(); continue; }

      const uri = reader.join(directory, name);
      let info: { type: number; size: number };
      try {
        info = await reader.stat(uri);
        abortIfNeeded(signal);
      } catch (error) { readError(childPath, 'inspect', error); continue; }
      if ((info.type & SYMLINK) !== 0) { skip(); continue; }
      if ((info.type & DIRECTORY) !== 0) {
        if (depth >= MAX_DEPTH) {
          skip(); truncated(`The directory depth limit (${MAX_DEPTH}) excluded ${childPath}.`);
        } else await walk(uri, childPath, depth + 1);
      } else if (info.type === FILE && shouldIncludePath(childPath)) {
        if (!Number.isSafeInteger(info.size) || info.size < 0) {
          skip(); result.stats.partial = true; note(`Invalid file size for ${childPath}.`);
        } else if (info.size > LIMITS.fileBytes) {
          skip(); defer(childPath); note(`The per-file size limit excluded ${childPath}.`);
        } else candidates.push({ path: childPath, size: info.size, uri });
      } else skip();
      if (entriesSeen % 100 === 0) onProgress?.({ phase: 'Discovering workspace sources', done: entriesSeen });
    }
  }

  abortIfNeeded(signal);
  onProgress?.({ phase: 'Discovering workspace sources', done: 0 });
  try {
    const info = await reader.stat(root);
    abortIfNeeded(signal);
    if ((info.type & SYMLINK) !== 0 || (info.type & DIRECTORY) === 0) {
      result.stats.partial = true;
      note('The workspace root is not a readable directory, or is a symbolic link.');
      return result;
    }
  } catch (error) { readError('', 'inspect', error); return result; }
  await walk(root, '', 0);
  abortIfNeeded(signal);

  // Selection happens before reading. Shared policy keeps agent metadata ahead
  // of ordinary modules when the project exceeds its file/declared-byte budget.
  const selection = selectFiles(candidates, { allowPartial: true });
  for (const path of selection.stats.deferredPaths ?? []) defer(path);
  const selected = selection.selected as typeof candidates;
  for (let index = 0; index < selected.length; index++) {
    abortIfNeeded(signal);
    const candidate = selected[index]!;
    if (result.stats.totalBytes >= LIMITS.totalBytes || candidate.size > LIMITS.totalBytes - result.stats.totalBytes) {
      defer(candidate.path);
      continue;
    }
    try {
      const bytes = await reader.readFile(candidate.uri);
      abortIfNeeded(signal);
      if (bytes.byteLength > LIMITS.fileBytes || bytes.byteLength > LIMITS.totalBytes - result.stats.totalBytes) {
        skip(); defer(candidate.path);
        note(`The actual content size excluded ${candidate.path}.`);
        continue;
      }
      let text: string;
      try {
        if (bytes.includes(0)) throw new Error('Binary source');
        text = decoder.decode(bytes).replace(/^\uFEFF/, '');
      } catch {
        skip(); result.stats.partial = true;
        note(`Unsupported text encoding or binary content in ${candidate.path}.`);
        continue;
      }
      result.files.push({ path: candidate.path, text });
      result.index.set(candidate.path, candidate.uri);
      result.stats.filesRead++;
      result.stats.totalBytes += bytes.byteLength;
    } catch (error) { readError(candidate.path, 'read', error); }
    onProgress?.({ phase: 'Reading workspace sources', done: index + 1, total: selected.length });
  }
  abortIfNeeded(signal);
  result.stats.deferredPaths = [...deferred];
  result.stats.deferredFiles = deferred.size;
  if (deferred.size) note(`${deferred.size} source files were deferred by analysis size limits.`);
  if (omittedNotes) result.notes.push(`${omittedNotes} additional diagnostic messages were omitted.`);
  onProgress?.({ phase: 'Reading workspace sources', done: selected.length, total: selected.length });
  return result;
}
