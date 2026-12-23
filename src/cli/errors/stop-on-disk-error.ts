import { StopError } from "./stop-error.js";

/** Tells the user first that a failure of the disk changed nothing. */
export const NOTHING_WRITTEN = "Nothing was written, because the disk reported an error.";

/**
 * Runs a step that works with files of the user. A failure of the disk, such as a folder without
 * permission, stops the command with a message. Any other error is a fault of the tool.
 */
export function stopOnDiskError<T>(outcome: string, step: () => T): T {
  try {
    return step();
  } catch (error) {
    throw explainDiskError(outcome, error);
  }
}

/** Says what the failure of the disk means for the user. Returns any other error as it is. */
export function explainDiskError(outcome: string, error: unknown): unknown {
  if (!isSystemError(error)) return error;
  return new StopError(`${outcome}\n${error.message}`, { cause: error });
}

function isSystemError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "syscall" in error;
}
