import { inspect } from "node:util";

/** The text for an error that the tool did not expect. The stack trace helps to find the cause. */
export function explainFault(error: unknown): string {
  return `error: The tool failed. This is a fault of the tool, not of your project.\n${inspect(error)}`;
}
