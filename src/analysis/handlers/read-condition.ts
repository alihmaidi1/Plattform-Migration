import ts from "typescript";
import type { Condition } from "../../models/index.js";
import { failure, reportCondition, type Result, success } from "../problems/index.js";
import { findConstantValue } from "./find-constant.js";
import { findInput } from "./find-input.js";
import type { HandlerScope } from "./handler-scope.js";
import { unwrap } from "./unwrap.js";

/** Reads a condition on values of the request. */
export function readCondition(expression: ts.Expression, scope: HandlerScope): Result<Condition> {
  const node = unwrap(expression);
  const input = findInput(node, scope);
  if (input) return success({ kind: "filled", input });
  const constant = findConstantValue(node, scope);
  if (constant) return readCondition(constant, scope);
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) {
    return negate(readCondition(node.operand, scope));
  }
  return ts.isBinaryExpression(node) ? readBinary(node, scope) : failure(reportCondition(node));
}

function readBinary(node: ts.BinaryExpression, scope: HandlerScope): Result<Condition> {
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
  scope: HandlerScope,
): Result<Condition> {
  const first = readCondition(left, scope);
  if (!first.ok) return first;
  const second = readCondition(right, scope);
  if (!second.ok) return second;
  return success({ kind, conditions: [first.value, second.value] });
}

function readComparison(node: ts.BinaryExpression, scope: HandlerScope): Result<Condition> {
  const left = unwrap(node.left);
  const right = unwrap(node.right);
  const condition = findComparison(left, right, scope) ?? findComparison(right, left, scope);
  return condition ? success(condition) : failure(reportCondition(node));
}

/** Compares an input on the left with a text, `undefined` or another input on the right. */
function findComparison(
  left: ts.Expression,
  right: ts.Expression,
  scope: HandlerScope,
): Condition | undefined {
  if (ts.isTypeOfExpression(left)) {
    const input = findInput(left.expression, scope);
    const isText = ts.isStringLiteralLike(right) && right.text === "string";
    return input && isText ? { kind: "single", input } : undefined;
  }
  const input = findInput(left, scope);
  if (!input) return;
  if (isUndefined(right, scope)) return { kind: "missing", input };
  const to = findText(right, scope) ?? findInput(right, scope);
  // Express 5 reads the query again each time, so a repeated name gives two lists that differ.
  if (typeof to === "object" && to.from === input.from && to.name === input.name) return;
  return to === undefined ? undefined : { kind: "equals", input, to };
}

function findText(node: ts.Expression, scope: HandlerScope): string | undefined {
  const value = unwrap(findConstantValue(node, scope) ?? node);
  return ts.isStringLiteralLike(value) ? value.text : undefined;
}

/** True for the `undefined` of JavaScript, not for a variable of that name. */
function isUndefined(node: ts.Expression, { checker }: HandlerScope): boolean {
  if (!ts.isIdentifier(node) || node.text !== "undefined") return false;
  return !checker.getSymbolAtLocation(node)?.declarations?.length;
}
