/** Linux says EACCES, and Windows mostly says EPERM. */
export const NO_PERMISSION = ["EACCES", "EPERM"];

/** The system refused or failed, for example because a path is too long or a disk is broken. */
export function isDiskError(error: unknown): error is Error {
  return error instanceof Error && "syscall" in error;
}

/** Node.js names the reason of a failed disk access in `code`. */
export function hasCode(error: unknown, codes: readonly string[]): boolean {
  return (
    error instanceof Error &&
    "code" in error &&
    typeof error.code === "string" &&
    codes.includes(error.code)
  );
}
