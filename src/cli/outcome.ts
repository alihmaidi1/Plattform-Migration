import type { Problem } from "../engine/index.js";

/** How a run of the tool ends. Every command ends as one of these, and `showOutcome` shows it. */
export type Outcome =
  | { kind: "success"; text: string }
  | { kind: "problem" | "wrong-command"; problem: Problem }
  | { kind: "stopped"; filesNote: string };

/** Scripts depend on these numbers, so a change needs a new decision (D-041). */
export const EXIT_CODES = {
  success: 0,
  problem: 1,
  "wrong-command": 2,
  stopped: 130,
} as const satisfies Record<Outcome["kind"], number>;
