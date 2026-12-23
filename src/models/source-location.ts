export interface SourceLocation {
  /** Relative to the source project, with forward slashes. */
  file: string;
  /** Starts at 1. */
  line: number;
}

/** Sorts by file and line, in the same order on every computer. */
export function compareSources(a: SourceLocation, b: SourceLocation): number {
  if (a.file !== b.file) return a.file < b.file ? -1 : 1;
  return a.line - b.line;
}
