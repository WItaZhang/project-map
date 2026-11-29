import { Worker } from 'node:worker_threads';
import type { GraphProject, SourceFile } from './types.ts';
import type { Progress } from './coordinator.ts';
const cancellation = () => Object.assign(new Error('Analysis cancelled.'), { name: 'AbortError' });

export function runAnalysis(files: SourceFile[], name: string, signal: AbortSignal, onProgress: (progress: Progress) => void, workerFile: string): Promise<GraphProject> {
  if (signal.aborted) return Promise.reject(cancellation());
  return new Promise((resolve, reject) => {
    const worker = new Worker(workerFile, { workerData: { files, name }, resourceLimits: { maxOldGenerationSizeMb: 256 } });
    let settled = false;
    const done = (error?: Error, project?: GraphProject) => {
      if (settled) return; settled = true;
      signal.removeEventListener('abort', abort);
      worker.removeAllListeners();
      // Worker termination is asynchronous; errors during teardown must still be handled.
      worker.on('error', () => {});
      void worker.terminate().catch(() => {});
      if (error) reject(error); else if (project) resolve(project); else reject(new Error('Parser returned no result.'));
    };
    const abort = () => done(cancellation());
    signal.addEventListener('abort', abort, { once: true });
    worker.on('message', (message: { type: string; project?: GraphProject; message?: string } & Progress) => {
      if (settled || signal.aborted) return;
      if (message.type === 'progress') onProgress(message);
      else if (message.type === 'result') done(undefined, message.project);
      else if (message.type === 'error') done(new Error(message.message || 'Workspace parsing failed.'));
    });
    worker.once('error', error => done(error));
    worker.once('exit', code => { if (!settled) done(new Error(`Parser worker stopped before completing (exit ${code}).`)); });
    if (signal.aborted) abort();
  });
}
