import type { Step } from "../../models/index.js";
import { findReadInputs } from "../behavior/index.js";
import type { Names } from "./write-operand.js";
import { writeSteps } from "./write-steps.js";
import { writeString } from "./write-string.js";

/** Writes the steps, after the variables for the values that they read from the request. */
export function writeWithReads(
  steps: readonly Step[],
  indent: string,
  names: Names,
  request: "Request" | "request",
): string {
  const reads = findReadInputs(steps).map((input) => {
    const read = input.from === "body" ? "ReadBody()" : `ReadQuery(${writeString(input.name)})`;
    return `var ${names.findVariable(input)} = ${request}.${read};`;
  });
  const code = writeSteps(steps, indent, names);
  if (reads.length === 0) return code;
  // Variables stand together, before the empty line.
  const gap = steps[0]?.kind === "keep" ? "\n" : "\n\n";
  return `${reads.join(`\n${indent}`)}${gap}${indent}${code}`;
}
