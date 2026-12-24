import type { Step } from "../../models/index.js";
import { writeCondition, type WriteInput, writeValue } from "../csharp/index.js";

/** Writes steps as C# statements. The first line has no indent, because its place has one. */
export function writeSteps(steps: readonly Step[], indent: string, writeInput: WriteInput): string {
  // An empty line follows each `if`, as in code written by hand.
  return steps.map((step) => writeStep(step, indent, writeInput)).join(`\n\n${indent}`);
}

function writeStep(step: Step, indent: string, writeInput: WriteInput): string {
  if (step.kind === "respond") {
    const start = step.status === 200 ? "Ok(" : `StatusCode(${String(step.status)}, `;
    const before = `return ${start}`;
    return `${before}${writeValue(step.body, { indent, before }, writeInput)});`;
  }
  const { condition, then, otherwise } = step;
  const code = `if (${writeCondition(condition, writeInput)})\n${writeBlock(then, indent, writeInput)}`;
  if (otherwise.length === 0) return code;
  const [only, second] = otherwise;
  const isElseIf = only?.kind === "decide" && !second;
  return isElseIf
    ? `${code}\n${indent}else ${writeStep(only, indent, writeInput)}`
    : `${code}\n${indent}else\n${writeBlock(otherwise, indent, writeInput)}`;
}

function writeBlock(steps: readonly Step[], indent: string, writeInput: WriteInput): string {
  const inner = `${indent}    `;
  const lines = steps.length === 0 ? "" : `${inner}${writeSteps(steps, inner, writeInput)}\n`;
  return `${indent}{\n${lines}${indent}}`;
}
