/** How a run of the tool ends. Every command ends as one of these, and `showOutcome` shows it. */
export type Outcome =
  | { kind: "success"; text: string }
  | { kind: "problem" | "wrong-command"; problem: Problem }
  | { kind: "stopped"; filesNote: string };

/** Every part is required, so no error can leave the user without a next step. */
export interface Problem {
  what: string;
  /** What the user gave or has, such as the folder that was not found. */
  value: string;
  next: string;
}

/** Scripts depend on these numbers, so a change needs a new decision (D-041). */
export const EXIT_CODES = {
  success: 0,
  problem: 1,
  "wrong-command": 2,
  stopped: 130,
} as const satisfies Record<Outcome["kind"], number>;
