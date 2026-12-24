import type { Condition } from "../../models/index.js";
import { type Names, writeOperand } from "./write-operand.js";
import { writeString } from "./write-string.js";

type Form = "as-is" | "opposite";

/** Writes a condition, or its opposite, as a C# expression. */
export function writeCondition(condition: Condition, names: Names, form: Form = "as-is"): string {
  const isOpposite = form === "opposite";
  switch (condition.kind) {
    case "not":
      return writeCondition(condition.condition, names, isOpposite ? "as-is" : "opposite");
    case "all":
    case "any":
      return writeGroup(condition, names, form);
    case "equals":
      return writeEquals(condition, names, form);
    case "true":
    case "missing":
    case "null":
    case "filled":
    case "single":
      return writeCheck(condition, names, form);
  }
}

/** Writes a question about one value. */
function writeCheck(
  { kind, input }: Extract<Condition, { kind: "true" | "missing" | "null" | "filled" | "single" }>,
  names: Names,
  form: Form,
): string {
  const value = writeOperand(input, names);
  const isOpposite = form === "opposite";
  switch (kind) {
    case "true":
      return `${isOpposite ? "!" : ""}${value}`;
    case "missing":
    case "null":
      return `${value} ${isOpposite ? "is not null" : "is null"}`;
    case "filled":
      return `${value} ${isOpposite ? 'is null or ""' : 'is not (null or "")'}`;
    case "single":
      return `${value} ${isOpposite ? "is not string" : "is string"}`;
  }
}

function writeEquals(
  { input, to }: Extract<Condition, { kind: "equals" }>,
  names: Names,
  form: Form,
): string {
  if (typeof to === "string") {
    return `${writeOperand(input, names)} ${form === "opposite" ? "is not" : "is"} ${writeString(to)}`;
  }
  return `${form === "opposite" ? "!" : ""}Equals(${writeOperand(input, names)}, ${writeOperand(to, names)})`;
}

function writeGroup(
  { kind, conditions }: Extract<Condition, { conditions: Condition[] }>,
  names: Names,
  form: Form,
): string {
  // The opposite of "a and b" is "not a or not b".
  const isAll = (kind === "all") === (form === "as-is");
  const parts = conditions.map((part) => {
    const code = writeCondition(part, names, form);
    return isGroup(part) ? `(${code})` : code;
  });
  return parts.join(isAll ? " && " : " || ");
}

function isGroup(condition: Condition): boolean {
  if (condition.kind === "not") return isGroup(condition.condition);
  return condition.kind === "all" || condition.kind === "any";
}
