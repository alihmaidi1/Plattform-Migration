import { isOperand, type Step, type Value } from "../../models/index.js";
import { writeChange } from "./write-change.js";
import { writeItem } from "./write-item.js";
import { writeCondition } from "./write-condition.js";
import { isInt, type Names, type Place, writeCall, writeWithDouble } from "./write-operand.js";
import { writeDouble } from "./write-number.js";
import { writeValue } from "./write-value.js";

/** Writes steps as C# statements. The first line has no indent, because its place has one. */
export function writeSteps(steps: readonly Step[], indent: string, names: Names): string {
  return steps
    .map((step, index) => {
      const code = writeStep(step, indent, names);
      const next = steps[index + 1];
      if (!next) return code;
      // An empty line follows each `if`, as in code written by hand. Variables stand together,
      // and so do changes.
      const isTogether = findGroup(step) !== "other" && findGroup(step) === findGroup(next);
      return `${code}${isTogether ? "\n" : "\n\n"}${indent}`;
    })
    .join("");
}

function findGroup({ kind }: Step): "variable" | "change" | "other" {
  if (kind === "keep") return "variable";
  return ["add", "set", "put", "replace", "run"].includes(kind) ? "change" : "other";
}

function writeStep(step: Step, indent: string, names: Names): string {
  switch (step.kind) {
    case "respond":
      return names.isAction
        ? writeActionAnswer(step, indent, names)
        : writeFunctionAnswer(step, indent, names);
    case "answer":
      return `return ${writeCall(step.call, names, { indent, before: "return " })};`;
    case "pass":
      return "return null;";
    case "ask": {
      const answer = names.findVariable({ kind: "named", name: step.name, can: [] });
      const call = writeCall(step.call, names);
      return `if (${call} is { } ${answer})\n${indent}{\n${indent}    return ${answer};\n${indent}}`;
    }
    case "return":
      return `return ${writeResult(step.value, { indent, before: "return " }, names)};`;
    case "keep": {
      const variable = names.findVariable({ kind: "named", name: step.name, can: [] });
      // `var` would make an int of a count, and no int equals a double inside an `object`.
      const before = `${isInt(step.value) ? "double" : "var"} ${variable} = `;
      return `${before}${writeStored(step.value, { indent, before }, names)};`;
    }
    case "add":
    case "set":
    case "put":
    case "replace":
    case "run":
      return writeChange(step, indent, names);
    case "decide":
      return writeDecision(step, indent, names);
  }
}

type Answer = Extract<Step, { kind: "respond" }>;

/** Uses the methods that every controller has. */
function writeActionAnswer({ status, body }: Answer, indent: string, names: Names): string {
  if (status === 204) return "return NoContent();";
  const start = status === 200 ? "Ok(" : `StatusCode(${writeStatus(status, names)}, `;
  const before = `return ${start}`;
  return `${before}${writeValue(body, { indent, before }, names)});`;
}

function writeFunctionAnswer({ status, body }: Answer, indent: string, names: Names): string {
  if (status === 204) return "return new NoContentResult();";
  const before = `return Answers.Json(${writeStatus(status, names)}, `;
  return `${before}${writeValue(body, { indent, before }, names)});`;
}

function writeStatus(status: Answer["status"], names: Names): string {
  return typeof status === "number" ? String(status) : `(int)${names.findVariable(status)}`;
}

/** A number is a double, as those of a body are, so that a caller can compare it with any other. */
function writeResult(value: Value, place: Place, names: Names): string {
  if (value.kind === "literal" && typeof value.value === "number") return writeDouble(value.value);
  if (isOperand(value)) return writeWithDouble(value, names);
  return writeStored(value, place, names);
}

function writeStored(value: Value, place: Place, names: Names): string {
  return value.kind === "new-item"
    ? writeItem(value, place.indent, names)
    : writeValue(value, place, names);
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
