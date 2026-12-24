import type { Step } from "../../models/index.js";
import { writeCondition } from "./write-condition.js";
import { type Names, writeOperand } from "./write-operand.js";
import { writeValue } from "./write-value.js";

/** Writes steps as C# statements. The first line has no indent, because its place has one. */
export function writeSteps(steps: readonly Step[], indent: string, names: Names): string {
  return steps
    .map((step, index) => {
      const code = writeStep(step, indent, names);
      const next = steps[index + 1];
      if (!next) return code;
      // An empty line follows each `if`, as in code written by hand. Variables stand together.
      const isTogether = step.kind === "keep" && next.kind === "keep";
      return `${code}${isTogether ? "\n" : "\n\n"}${indent}`;
    })
    .join("");
}

function writeStep(step: Step, indent: string, names: Names): string {
  switch (step.kind) {
    case "respond": {
      const start = step.status === 200 ? "Ok(" : `StatusCode(${String(step.status)}, `;
      const before = `return ${start}`;
      return `${before}${writeValue(step.body, { indent, before }, names)});`;
    }
    case "return":
      return `return ${writeValue(step.value, { indent, before: "return " }, names)};`;
    case "keep": {
      const variable = names.findVariable({ kind: "named", name: step.name, can: [] });
      return `var ${variable} = ${writeOperand(step.value, names)};`;
    }
    case "decide":
      return writeDecision(step, indent, names);
  }
}

function writeDecision(
  { condition, then, otherwise }: Extract<Step, { kind: "decide" }>,
  indent: string,
  names: Names,
): string {
  const code = `if (${writeCondition(condition, names)})\n${writeBlock(then, indent, names)}`;
  if (otherwise.length === 0) return code;
  const [only, second] = otherwise;
  const isElseIf = only?.kind === "decide" && !second;
  return isElseIf
    ? `${code}\n${indent}else ${writeDecision(only, indent, names)}`
    : `${code}\n${indent}else\n${writeBlock(otherwise, indent, names)}`;
}

function writeBlock(steps: readonly Step[], indent: string, names: Names): string {
  const inner = `${indent}    `;
  const lines = steps.length === 0 ? "" : `${inner}${writeSteps(steps, inner, names)}\n`;
  return `${indent}{\n${lines}${indent}}`;
}
