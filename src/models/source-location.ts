export interface SourceLocation {
  /** Relative to the source project, with forward slashes. */
  file: string;
  /** Starts at 1. */
  line: number;
}

/** A copy in the order of file and line, which is the same on every computer. */
export function sortBySource<T extends { source: SourceLocation }>(items: readonly T[]): T[] {
  return items.toSorted((a, b) => compareSources(a.source, b.source));
}

function compareSources(a: SourceLocation, b: SourceLocation): number {
  if (a.file !== b.file) return a.file < b.file ? -1 : 1;
  return a.line - b.line;
}
