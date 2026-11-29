import type { GraphProject, ScanResult, SourceFile } from './types.ts';
export interface Progress { phase: string; done: number; total?: number }
export interface ScanStatus { state: 'scanning' | 'parsing' | 'idle' | 'error'; message: string; progress?: number; hasSnapshot: boolean }
export interface CoordinatorOptions<U> {
  scan: (signal: AbortSignal, progress: (event: Progress) => void) => Promise<ScanResult<U>>;
  analyze: (files: SourceFile[], signal: AbortSignal, progress: (event: Progress) => void) => Promise<GraphProject>;
  onSnapshot: (project: GraphProject, result: ScanResult<U>, generation: number) => void;
  onStatus: (status: ScanStatus) => void;
  timeoutMs?: number;
}
const abortError = () => Object.assign(new Error('Analysis cancelled.'), { name: 'AbortError' });

export class ScanCoordinator<U> {
  private options: CoordinatorOptions<U>;
  private controller?: AbortController;
  private disposed = false;
  private hasSnapshot = false;
  private sequence = 0;
  private scanTail: Promise<void> = Promise.resolve();
  constructor(options: CoordinatorOptions<U>) { this.options = options; }
  get generation() { return this.sequence; }
  async refresh(): Promise<void> {
    if (this.disposed) return;
    this.controller?.abort();
    const controller = new AbortController();
    this.controller = controller;
    const generation = ++this.sequence;
    const current = () => !this.disposed && this.sequence === generation;
    const status = (state: ScanStatus['state'], message: string, progress?: number) => {
      if (current()) this.options.onStatus({ state, message, ...(progress === undefined ? {} : { progress }), hasSnapshot: this.hasSnapshot });
    };
    let phase: 'scanning' | 'parsing' = 'scanning';
    const progress = (event: Progress) => {
      if (!controller.signal.aborted) status(phase, event.phase, event.total ? Math.min(1, Math.max(0, event.done / event.total)) : undefined);
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    let timedOut = false;
    const aborted = new Promise<never>((_, reject) => {
      controller.signal.addEventListener('abort', () => reject(abortError()), { once: true });
    });
    timer = setTimeout(() => { timedOut = true; controller.abort(); }, this.options.timeoutMs ?? 60000);
    try {
      status('scanning', 'Reading workspace files…');
      // workspace.fs reads cannot be interrupted after admission. Keep at most
      // one scan in I/O even when the user supersedes an in-flight read repeatedly.
      const scan = this.scanTail.then(() => {
        if (controller.signal.aborted || !current()) throw abortError();
        return this.options.scan(controller.signal, progress);
      });
      this.scanTail = scan.then(() => {}, () => {});
      const result = await Promise.race([scan, aborted]);
      if (!current() || controller.signal.aborted) return;
      phase = 'parsing'; status('parsing', 'Analyzing workspace…');
      const project = await Promise.race([this.options.analyze(result.files, controller.signal, progress), aborted]);
      if (!current() || controller.signal.aborted) return;
      project.meta.stats = { ...project.meta.stats, ...result.stats };
      project.meta.notes = [...(project.meta.notes ?? []), ...result.notes];
      this.options.onSnapshot(project, result, generation);
      this.hasSnapshot = true;
      status('idle', 'Map updated.');
    } catch (error) {
      if (!current()) return;
      if (timedOut) status('error', 'Workspace analysis timed out. Exclude large directories and refresh.');
      else if (controller.signal.aborted) status('idle', 'Analysis cancelled.');
      else status('error', error instanceof Error ? error.message : 'Workspace analysis failed.');
    } finally {
      clearTimeout(timer);
      if (this.controller === controller) this.controller = undefined;
    }
  }
  cancel(): void {
    if (this.disposed) return;
    ++this.sequence; this.controller?.abort(); this.controller = undefined;
    this.options.onStatus({ state: 'idle', message: 'Analysis cancelled.', hasSnapshot: this.hasSnapshot });
  }
  dispose(): void {
    this.disposed = true; ++this.sequence; this.controller?.abort(); this.controller = undefined;
  }
}
