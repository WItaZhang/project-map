import { parentPort, workerData } from 'node:worker_threads';
import { analyzeProject } from '../vendor/project-map/analyze.js';
import { normalizeFiles } from '../vendor/project-map/importer.js';
import type { SourceFile } from './types.ts';
try {
  const { files, name } = workerData as { files: SourceFile[]; name: string };
  const imported = normalizeFiles(files, { stripRoot: false, allowPartial: true });
  const project = analyzeProject(imported.files, { name, onProgress: (event: unknown) => parentPort?.postMessage({ type: 'progress', ...(event as object) }) });
  parentPort?.postMessage({ type: 'result', project });
} catch (error) {
  parentPort?.postMessage({ type: 'error', message: error instanceof Error ? error.message : 'Workspace parsing failed.' });
}
