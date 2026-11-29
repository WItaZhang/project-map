import type { GraphProject, SourceFile } from '../../src/types.ts';
export function analyzeProject(files: SourceFile[], options?: { name?: string; onProgress?: (progress: { phase: string; done: number; total?: number }) => void }): GraphProject;
