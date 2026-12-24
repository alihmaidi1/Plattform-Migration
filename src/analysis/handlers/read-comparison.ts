import ts from "typescript";
import {
  type Condition,
  findKinds,
  isOnly,
  mayBeMissing,
  type Operand,
  type Scalar,
  type ValueKind,
} from "../../models/index.js";
import { failure, reportCondition, type Result, success } from "../problems/index.js";
import { findPlainLiteral, isUndefined, unwrap } from "../syntax/index.js";
import { findConstantValue } from "./find-constant.js";
import type { FunctionScope } from "./function-scope.js";
import { readOperand } from "./read-operand.js";

/** Reads `one === other`. */
export function readComparison(node: ts.BinaryExpression, scope: FunctionScope): Result<Condition> {
  const left = unwrap(node.left);
  const right = unwrap(node.right);
  for (const side of [left, right]) {
    const operand = readOperand(ts.isTypeOfExpression(side) ? side.expression : side, scope);
    if (operand && !operand.ok) return operand;
  }
  const condition = findComparison(left, right, scope) ?? findComparison(right, left, scope);
  return condition ? success(condition) : failure(reportCondition(node));
}

/** Compares an operand on the left with a literal, `undefined` or another operand. */
function findComparison(
  left: ts.Expression,
  right: ts.Expression,
  scope: FunctionScope,
): Condition | undefined {
  if (ts.isTypeOfExpression(left)) return findTypeCheck(left.expression, right, scope);
  const input = findOperand(left, scope);
  if (!input) return;
  if (isUndefined(right, scope.project.checker)) return findMissingCheck(input);
  if (right.kind === ts.SyntaxKind.NullKeyword) return findNullCheck(input);
  const to = findScalar(right, scope) ?? findOperand(right, scope);
  if (to === undefined) return;
  const isAsked =
    typeof to === "object" ? areComparable(input, to) : mayBe(input, findScalarKind(to));
  return isAsked ? { kind: "equals", input, to } : undefined;
}

const TYPE_NAMES: ReadonlyMap<string, "text" | "number" | "boolean"> = new Map([
  ["string", "text"],
  ["number", "number"],
  ["boolean", "boolean"],
]);

/** Reads `typeof value === "string"`. */
function findTypeCheck(
  value: ts.Expression,
  type: ts.Expression,
  scope: FunctionScope,
): Condition | undefined {
  const input = findOperand(value, scope);
  if (!input || !ts.isStringLiteralLike(type)) return;
  if (type.text === "undefined") return findMissingCheck(input);
  const as = TYPE_NAMES.get(type.text);
  return as && mayBe(input, as) ? { kind: "typed", input, as } : undefined;
}

// An operand that can be both missing and null is not asked, because a target may not tell them apart.
function findMissingCheck(input: Operand): Condition | undefined {
  const kinds = findKinds(input);
  const isClear = !kinds.includes("null") && (mayBeMissing(input) || mayBe(input, "text"));
  return isClear ? { kind: "missing", input } : undefined;
}

function findNullCheck(input: Operand): Condition | undefined {
  const kinds = findKinds(input);
  // A target may not tell null from missing. It can for JSON, where null is a value of its own.
  const isClear = kinds.includes("null") ? !mayBeMissing(input) : mayBe(input, "null");
  return isClear ? { kind: "null", input } : undefined;
}

function findOperand(node: ts.Expression, scope: FunctionScope): Operand | undefined {
  const operand = readOperand(node, scope);
  return operand?.ok ? operand.value : undefined;
}

/**
 * True when the operand can be a value of this kind. JSON can hold every kind. A parameter may be
 * asked for any kind, because a call that is read later can give it other values.
 */
function mayBe(operand: Operand, kind: ValueKind): boolean {
  if (operand.kind === "named" && isOnly(operand, "text")) return true;
  return findKinds(operand).some((found) => found === kind || found === "json");
}

/** False when the answer depends on more than the two values. */
function areComparable(one: Operand, other: Operand): boolean {
  if (!isPlain(one) || !isPlain(other) || !canBeEqual(one, other)) return false;
  if (mayBothBeNaN(one, other)) return false;
  if (!mayBeTexts(one) || !mayBeTexts(other)) return true;
  // Two lists are equal only when they are the same one. Express 5 reads the query again each
  // time, so a repeated name gives two lists that differ. A parameter may hold either.
  return one.kind === "input" && other.kind === "input" && one.name !== other.name;
}

function isPlain(operand: Operand): boolean {
  return isOnly(operand, "text", "texts", "missing", "null", "json", "number", "boolean");
}

/**
 * NaN does not equal itself, but a target may say so when it compares values of any type. An item
 * of a list, JSON and a count never hold it.
 */
function mayBothBeNaN(one: Operand, other: Operand): boolean {
  const operands = [one, other];
  const areNumbers = operands.every((operand) => isOnly(operand, "number", "missing", "null"));
  return !areNumbers && operands.every(mayBeNaN);
}

function mayBeNaN(operand: Operand): boolean {
  const isWorkedOut = ["named", "call", "conversion"].includes(operand.kind);
  return isWorkedOut && findKinds(operand).includes("number");
}

/** False for a text and a number, which `===` never finds equal, so the source has a mistake. */
function canBeEqual(one: Operand, other: Operand): boolean {
  const others = findKinds(other);
  // C# writes null and a missing value alike.
  const hasNull = [one, other].some((operand) => findKinds(operand).includes("null"));
  if (hasNull && (mayBeMissing(one) || mayBeMissing(other))) return false;
  return findKinds(one).some(
    (kind) => mayBe(other, kind) || (kind === "json" && others.length > 0),
  );
}

function mayBeTexts(operand: Operand): boolean {
  return findKinds(operand).includes("texts");
}

function findScalar(node: ts.Expression, scope: FunctionScope): Scalar | undefined {
  const value = findPlainLiteral(unwrap(findConstantValue(node, scope) ?? node));
  return value ?? undefined;
}

function findScalarKind(value: Scalar): ValueKind {
  if (typeof value === "string") return "text";
  return typeof value === "number" ? "number" : "boolean";
}
