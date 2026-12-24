import ts from "typescript";
import {
  type Condition,
  findKinds,
  isOnly,
  isRequestLike,
  type Operand,
} from "../../models/index.js";
import { failure, reportCondition, type Result, success } from "../problems/index.js";
import { findConstantValue } from "./find-constant.js";
import type { FunctionScope } from "./function-scope.js";
import { isUndefined } from "./is-undefined.js";
import { readOperand } from "./read-operand.js";
import { unwrap } from "./unwrap.js";

/** Reads a condition on values that are known only when the project runs. */
export function readCondition(expression: ts.Expression, scope: FunctionScope): Result<Condition> {
  const node = unwrap(expression);
  const operand = readOperand(node, scope);
  if (operand) return operand.ok ? readTruth(operand.value, node) : operand;
  const constant = findConstantValue(node, scope);
  if (constant) return readCondition(constant, scope);
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) {
    return negate(readCondition(node.operand, scope));
  }
  return ts.isBinaryExpression(node) ? readBinary(node, scope) : failure(reportCondition(node));
}

/** What `if (value)` asks. */
function readTruth(input: Operand, node: ts.Expression): Result<Condition> {
  if (isOnly(input, "boolean")) return success({ kind: "true", input });
  // `filled` does not cover 0 and false, which count as no in JavaScript.
  return isOnly(input, "text", "texts", "missing", "null", "object")
    ? success({ kind: "filled", input })
    : failure(reportCondition(node));
}

function readBinary(node: ts.BinaryExpression, scope: FunctionScope): Result<Condition> {
  const operator = node.operatorToken.kind;
  if (operator === ts.SyntaxKind.AmpersandAmpersandToken) return readPair("all", node, scope);
  if (operator === ts.SyntaxKind.BarBarToken) return readPair("any", node, scope);
  if (operator === ts.SyntaxKind.EqualsEqualsEqualsToken) return readComparison(node, scope);
  return operator === ts.SyntaxKind.ExclamationEqualsEqualsToken
    ? negate(readComparison(node, scope))
    : failure(reportCondition(node));
}

function negate(condition: Result<Condition>): Result<Condition> {
  if (!condition.ok) return condition;
  return success({ kind: "not", condition: condition.value });
}

function readPair(
  kind: "all" | "any",
  { left, right }: ts.BinaryExpression,
  scope: FunctionScope,
): Result<Condition> {
  const first = readCondition(left, scope);
  if (!first.ok) return first;
  const second = readCondition(right, scope);
  if (!second.ok) return second;
  return success({ kind, conditions: [first.value, second.value] });
}

function readComparison(node: ts.BinaryExpression, scope: FunctionScope): Result<Condition> {
  const left = unwrap(node.left);
  const right = unwrap(node.right);
  for (const side of [left, right]) {
    const operand = readOperand(ts.isTypeOfExpression(side) ? side.expression : side, scope);
    if (operand && !operand.ok) return operand;
  }
  const condition = findComparison(left, right, scope) ?? findComparison(right, left, scope);
  return condition ? success(condition) : failure(reportCondition(node));
}

/** Compares an operand on the left with a text, `undefined`, `null` or another operand. */
function findComparison(
  left: ts.Expression,
  right: ts.Expression,
  scope: FunctionScope,
): Condition | undefined {
  if (ts.isTypeOfExpression(left)) {
    const input = findOperand(left.expression, scope);
    const isText = ts.isStringLiteralLike(right) && right.text === "string";
    return input && mayBeText(input) && isText ? { kind: "single", input } : undefined;
  }
  const input = findOperand(left, scope);
  if (!input) return;
  if (isUndefined(right, scope.project.checker)) return findMissingCheck(input);
  if (right.kind === ts.SyntaxKind.NullKeyword) return findNullCheck(input);
  const to = findText(right, scope) ?? findOperand(right, scope);
  if (to === undefined || !mayBeText(input)) return;
  return typeof to === "string" || areComparable(input, to)
    ? { kind: "equals", input, to }
    : undefined;
}

// An operand that can be both missing and null is not asked, because a target may not tell them apart.
function findMissingCheck(input: Operand): Condition | undefined {
  const kinds = findKinds(input);
  const isClear = !kinds.includes("null") && (kinds.includes("missing") || mayBeText(input));
  return isClear ? { kind: "missing", input } : undefined;
}

function findNullCheck(input: Operand): Condition | undefined {
  const kinds = findKinds(input);
  const isClear = kinds.includes("null") && !kinds.includes("missing");
  return isClear ? { kind: "null", input } : undefined;
}

function findOperand(node: ts.Expression, scope: FunctionScope): Operand | undefined {
  const operand = readOperand(node, scope);
  return operand?.ok ? operand.value : undefined;
}

function mayBeText(operand: Operand): boolean {
  return findKinds(operand).includes("text");
}

/** False when the answer depends on more than the two values. */
function areComparable(one: Operand, other: Operand): boolean {
  if (!isRequestLike(one) || !isRequestLike(other)) return false;
  if (isOnly(one, "text", "missing") || isOnly(other, "text", "missing")) return true;
  // Two lists are equal only when they are the same one. Express 5 reads the query again each
  // time, so a repeated name gives two lists that differ. A parameter may hold either.
  return one.kind === "input" && other.kind === "input" && one.name !== other.name;
}

function findText(node: ts.Expression, scope: FunctionScope): string | undefined {
  const value = unwrap(findConstantValue(node, scope) ?? node);
  return ts.isStringLiteralLike(value) ? value.text : undefined;
}
