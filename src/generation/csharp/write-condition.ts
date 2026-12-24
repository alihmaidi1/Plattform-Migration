import {
  type Condition,
  findKinds,
  type Operand,
  type Scalar,
  type ValueKind,
} from "../../models/index.js";
import { mayBeJson } from "../behavior/index.js";
import { writeDouble } from "./write-number.js";
import { type Names, writeOperand } from "./write-operand.js";
import { writeString } from "./write-string.js";
import { writeType } from "./write-type.js";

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
    case "typed":
      return writeCheck(condition, names, form);
  }
}

type Check = Extract<Condition, { kind: "true" | "missing" | "null" | "filled" | "typed" }>;

const TYPES = { text: "string", number: "double", boolean: "bool" };

/** Writes a question about one value. */
function writeCheck(check: Check, names: Names, form: Form): string {
  const { kind, input } = check;
  const value = writeOperand(input, names);
  const isOpposite = form === "opposite";
  const not = isOpposite ? "!" : "";
  // The other values of a body are more than C# patterns for a text can tell apart.
  if (mayBeJson(input) && kind === "filled") return `${not}${value}.IsFilled()`;
  if (mayBeJson(input) && kind === "null") return `${not}${value}.IsJsonNull()`;
  switch (kind) {
    case "true":
      return `${not}${value}`;
    case "missing":
    case "null":
      return `${value} ${isOpposite ? "is not null" : "is null"}`;
    case "filled":
      return `${value} ${isOpposite ? 'is null or ""' : 'is not (null or "")'}`;
    case "typed":
      return `${writeAsObject(value, input, check.as)} ${isOpposite ? "is not" : "is"} ${TYPES[check.as]}`;
  }
}

function writeEquals(
  { input, to }: Extract<Condition, { kind: "equals" }>,
  names: Names,
  form: Form,
): string {
  if (typeof to !== "object") {
    const value = writeAsObject(writeOperand(input, names), input, findScalarKind(to));
    return `${value} ${form === "opposite" ? "is not" : "is"} ${writeScalar(to)}`;
  }
  return `${form === "opposite" ? "!" : ""}Equals(${writeOperand(input, names)}, ${writeOperand(to, names)})`;
}

/**
 * C# does not compile a question such as `text is 5`, which is always false in JavaScript, and
 * warns about `answer is bool` for a bool.
 */
function writeAsObject(code: string, input: Operand, asked: ValueKind): string {
  const type = writeType(findKinds(input));
  const isClear = type.startsWith("object") || (type.startsWith("string") && asked === "text");
  return isClear ? code : `(object?)${code}`;
}

function findScalarKind(value: Scalar): "text" | "number" | "boolean" {
  if (typeof value === "string") return "text";
  return typeof value === "number" ? "number" : "boolean";
}

/** Numbers of a body or a function are doubles, which a plain `5` would not match. */
function writeScalar(value: Scalar): string {
  if (typeof value === "string") return writeString(value);
  return typeof value === "number" ? writeDouble(value) : String(value);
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
