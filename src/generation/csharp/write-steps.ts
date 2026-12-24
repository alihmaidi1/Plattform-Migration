import type { Step, Value } from "../../models/index.js";
import { writeCondition } from "./write-condition.js";
import { isInt, type Names } from "./write-operand.js";
import { writeDouble } from "./write-number.js";
import { type Place, writeValue } from "./write-value.js";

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
      return `return ${writeResult(step.value, { indent, before: "return " }, names)};`;
    case "keep": {
      const variable = names.findVariable({ kind: "named", name: step.name, can: [] });
      // `var` would make an int of a count, and no int equals a double inside an `object`.
      const before = `${isInt(step.value) ? "double" : "var"} ${variable} = `;
      return `${before}${writeValue(step.value, { indent, before }, names)};`;
    }
    case "decide":
      return writeDecision(step, indent, names);
  }
}

/** A number is a double, as those of a body are, so that a caller can compare it with any other. */
function writeResult(value: Value, place: Place, names: Names): string {
  if (value.kind === "literal" && typeof value.value === "number") return writeDouble(value.value);
  return `${isInt(value) ? "(double)" : ""}${writeValue(value, place, names)}`;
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
