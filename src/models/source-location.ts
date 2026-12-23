export interface SourceLocation {
  /** Relative to the source project, with forward slashes. */
  file: string;
  /** Starts at 1. */
  line: number;
}
