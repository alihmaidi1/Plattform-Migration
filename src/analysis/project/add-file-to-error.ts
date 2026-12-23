/** Runs a step that reads one file. When the step fails unexpectedly, the error names the file. */
export function addFileToError<T>(path: string, step: () => T): T {
  try {
    return step();
  } catch (cause) {
    throw new Error(`Reading ${path} failed.`, { cause });
  }
}
