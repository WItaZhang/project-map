import type { SourceFile } from '../../src/types.ts';
export const LIMITS: Readonly<{ archiveBytes: number; fileBytes: number; totalBytes: number; files: number; entries: number }>;
export function normalizePath(path: string): string;
export function isAcceptedPath(path: string): boolean;
export function selectFiles<T extends { path: string; size: number }>(entries: T[], options?: { allowPartial?: boolean }): { selected: T[]; stats: { partial?: boolean; deferredFiles?: number; deferredPaths?: string[] } };
export function normalizeFiles(files: SourceFile[], options?: { stripRoot?: boolean | 'auto'; allowPartial?: boolean }): { files: SourceFile[]; rootName: string; stats: Record<string, unknown> };
