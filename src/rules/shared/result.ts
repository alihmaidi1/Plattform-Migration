/** The one shape of success and failure. A fault of the tool itself is thrown instead. */
export type Result<T> = { ok: true; value: T } | { ok: false; problem: Problem };

/** Every part is required, so no error can leave the user without a next step. */
export interface Problem {
  what: string;
  /** What the user gave or has, one per line. Empty when `what` already names it. */
  values: readonly string[];
  /** Stands right below `what` when there are no values. */
  next: string;
}

export function success<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function failure(problem: Problem): { ok: false; problem: Problem } {
  return { ok: false, problem };
}
