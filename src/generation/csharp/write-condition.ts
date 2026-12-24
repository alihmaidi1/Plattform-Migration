import type { Condition } from "../../models/index.js";
import type { WriteInput } from "./write-input.js";
import { writeString } from "./write-string.js";

type Form = "as-is" | "opposite";

/** Writes a condition, or its opposite, as a C# expression. */
export function writeCondition(
  condition: Condition,
  writeInput: WriteInput,
  form: Form = "as-is",
): string {
  const isOpposite = form === "opposite";
  switch (condition.kind) {
    case "not":
      return writeCondition(condition.condition, writeInput, isOpposite ? "as-is" : "opposite");
    case "all":
    case "any":
      return writeGroup(condition, writeInput, form);
    case "missing":
      return `${writeInput(condition.input)} ${isOpposite ? "is not null" : "is null"}`;
    case "filled":
      return `${writeInput(condition.input)} ${isOpposite ? 'is null or ""' : 'is not (null or "")'}`;
    case "single":
      return `${writeInput(condition.input)} ${isOpposite ? "is not string" : "is string"}`;
    case "equals":
      return writeEquals(condition, writeInput, form);
  }
}

function writeEquals(
  { input, to }: Extract<Condition, { kind: "equals" }>,
  writeInput: WriteInput,
  form: Form,
): string {
  if (typeof to === "string") {
    return `${writeInput(input)} ${form === "opposite" ? "is not" : "is"} ${writeString(to)}`;
  }
  return `${form === "opposite" ? "!" : ""}Equals(${writeInput(input)}, ${writeInput(to)})`;
}

function writeGroup(
  { kind, conditions }: Extract<Condition, { conditions: Condition[] }>,
  writeInput: WriteInput,
  form: Form,
): string {
  // The opposite of "a and b" is "not a or not b".
  const isAll = (kind === "all") === (form === "as-is");
  const parts = conditions.map((part) => {
    const code = writeCondition(part, writeInput, form);
    return isGroup(part) ? `(${code})` : code;
  });
  return parts.join(isAll ? " && " : " || ");
}

function isGroup(condition: Condition): boolean {
  if (condition.kind === "not") return isGroup(condition.condition);
  return condition.kind === "all" || condition.kind === "any";
}
