// An old Node.js loads this file too, so it imports no package.
import type { Problem } from "../engine/index.js";
import { EXIT_CODES, type Outcome } from "./outcome.js";

/** Prints how the run ended, and returns the exit code. Results and errors use different outputs. */
export function showOutcome(outcome: Outcome): number {
  switch (outcome.kind) {
    case "success":
      console.log(outcome.text);
      break;
    case "problem":
    case "wrong-command":
      console.error(formatProblem(outcome.problem));
      break;
    case "stopped":
      console.error(`Stopped. ${outcome.filesNote}`);
      break;
  }
  return EXIT_CODES[outcome.kind];
}

function formatProblem({ what, values, next }: Problem): string {
  const details = values.length === 0 ? "" : `${values.map((value) => `  ${value}\n`).join("")}\n`;
  return `${colorRed("Error:")} ${what}\n${details}${next}`;
}

/** Only for a person at a terminal. `hasColors` also says no when NO_COLOR is set. */
function colorRed(text: string): string {
  const showsColors = process.stderr.isTTY && process.stderr.hasColors();
  return showsColors ? `\u001b[31m${text}\u001b[39m` : text;
}
