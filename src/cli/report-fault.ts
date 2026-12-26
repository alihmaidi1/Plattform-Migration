// An old Node.js loads this file, so it imports no package.
import { inspect } from "node:util";
import type { Problem } from "../engine/index.js";

const REPORT_PAGE = "https://github.com/alihmaidi1/Plattform-Migration/issues";

/** `error` is `unknown`, because JavaScript can throw anything. */
export function reportFault(error: unknown, showsDetails: boolean): Problem {
  const what = "fmigration itself has a fault. This is not your mistake, and nothing was written.";
  if (showsDetails) {
    const next = `Please report it with these details:\n  ${REPORT_PAGE}`;
    return { what, values: inspect(error).split("\n"), next };
  }
  return {
    what,
    values: [error instanceof Error ? error.message : String(error)],
    next: `Add --debug to the command to see the details, and please report them:\n  ${REPORT_PAGE}`,
  };
}

export function reportUnwrittenOutput(error: Error): Problem {
  return {
    what: "the output could not be written.",
    values: [error.message],
    next: "Check the place that the output goes to and run the command again.",
  };
}
