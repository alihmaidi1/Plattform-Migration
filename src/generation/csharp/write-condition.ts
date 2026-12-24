import {
  type Condition,
  findKinds,
  isOnly,
  mayBeNaN,
  type Operand,
  type Scalar,
  type ValueKind,
} from "../../models/index.js";
import { mayBeJson } from "../behavior/index.js";
import { writeDouble, writeNumber } from "./write-number.js";
import { type Names, writeOperand, writeWithDouble } from "./write-operand.js";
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
    case "no-number":
    case "typed":
      return writeCheck(condition, names, form);
  }
}

type Check = Extract<
  Condition,
  { kind: "true" | "missing" | "null" | "filled" | "no-number" | "typed" }
>;

const TYPES = { text: "string", number: "double", boolean: "bool" };

/** Writes a question about one value. */
function writeCheck(check: Check, names: Names, form: Form): string {
  const { kind, input } = check;
  const value = writeOperand(input, names);
  const isOpposite = form === "opposite";
  const not = isOpposite ? "!" : "";
  switch (kind) {
    case "true":
      return `${not}${value}`;
    case "no-number":
      return `${not}double.IsNaN(${value})`;
    case "null":
      if (mayBeJson(input)) return `${not}${value}.IsJsonNull()`;
      return `${value} ${isOpposite ? "is not null" : "is null"}`;
    case "missing":
      return `${value} ${isOpposite ? "is not null" : "is null"}`;
    case "filled":
      return writeFilled(value, input, isOpposite);
    case "typed":
      // The type of the variable already says the rest.
      if (isOnly(input, check.as, "missing", "null") && !isOnly(input, check.as)) {
        return `${value} ${isOpposite ? "is null" : "is not null"}`;
      }
      return `${writeAsObject(writeWithDouble(input, names), input, check.as)} ${isOpposite ? "is not" : "is"} ${TYPES[check.as]}`;
  }
}

/** Asks whether a value counts as true in JavaScript, where an empty text does not. */
function writeFilled(value: string, input: Operand, isOpposite: boolean): string {
  // The other values of a body are more than C# patterns for a text can tell apart.
  if (mayBeJson(input)) return `${isOpposite ? "!" : ""}${value}.IsFilled()`;
  if (isOnly(input, "item", "items", "missing", "null")) {
    return `${value} ${isOpposite ? "is null" : "is not null"}`;
  }
  if (isOnly(input, "boolean", "missing", "null")) {
    return `${value} ${isOpposite ? "is not true" : "is true"}`;
  }
  const empty = isOnly(input, "number", "missing", "null") ? "0" : '""';
  return `${value} ${isOpposite ? `is null or ${empty}` : `is not (null or ${empty})`}`;
}

function writeEquals(
  condition: Extract<Condition, { kind: "equals" }>,
  names: Names,
  form: Form,
): string {
  const { input, to } = condition;
  const isOpposite = form === "opposite";
  const operator = isOpposite ? "!=" : "==";
  if (typeof to === "number" && isOnly(input, "number", "missing", "null")) {
    return `${writeOperand(input, names)} ${operator} ${writeNumber(to)}`;
  }
  if (typeof to !== "object") {
    const isAnswer = typeof to === "boolean" && isOnly(input, "boolean", "missing", "null");
    const code = writeOperand(input, names);
    const value = isAnswer ? code : writeAsObject(code, input, findScalarKind(to));
    return `${value} ${isOpposite ? "is not" : "is"} ${writeScalar(to)}`;
  }
  if (haveOneType(input, to)) {
    return `${writeOperand(input, names)} ${operator} ${writeOperand(to, names)}`;
  }
  const values = [input, to].map((operand) => writeWithDouble(operand, names));
  const code = `${isOpposite ? "!" : ""}Equals(${values.join(", ")})`;
  if (!needsNaNCheck(condition)) return code;
  const value = values[input.kind === "property" ? 0 : 1] ?? "";
  return isOpposite ? `${value} is double.NaN || ${code}` : `${value} is not double.NaN && ${code}`;
}

/** `Equals` says that NaN equals itself. */
function needsNaNCheck({ input, to }: Extract<Condition, { kind: "equals" }>): boolean {
  if (typeof to !== "object" || haveOneType(input, to)) return false;
  return mayBeNaN(input) && mayBeNaN(to);
}

/** True when `==` compares two texts, two numbers or two answers, and not two objects. */
function haveOneType(one: Operand, other: Operand): boolean {
  const [type, second] = [one, other].map((operand) =>
    writeType(findKinds(operand)).replace("?", ""),
  );
  return type === second && type !== "object";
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
  if (condition.kind === "equals") return needsNaNCheck(condition);
  return condition.kind === "all" || condition.kind === "any";
}
