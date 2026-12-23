import ts from "typescript";
import type { JsonValue } from "../../models/index.js";
import { failure, reportResponseBody, type Result, success } from "../problems/index.js";

/** Reads a literal expression. The problem points at the exact part that is not a literal. */
export function readJson(node: ts.Expression): Result<JsonValue> {
  if (
    ts.isParenthesizedExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node)
  ) {
    return readJson(node.expression);
  }
  if (ts.isStringLiteralLike(node)) return success(node.text);
  if (ts.isNumericLiteral(node)) return readNumber(node, node, 1);
  if (
    ts.isPrefixUnaryExpression(node) &&
    node.operator === ts.SyntaxKind.MinusToken &&
    ts.isNumericLiteral(node.operand)
  ) {
    return readNumber(node, node.operand, -1);
  }
  if (node.kind === ts.SyntaxKind.TrueKeyword) return success(true);
  if (node.kind === ts.SyntaxKind.FalseKeyword) return success(false);
  if (node.kind === ts.SyntaxKind.NullKeyword) return success(null);
  if (ts.isArrayLiteralExpression(node)) return readArray(node);
  if (ts.isObjectLiteralExpression(node)) return readObject(node);
  return failure(reportResponseBody(node));
}

function readNumber(
  node: ts.Expression,
  literal: ts.NumericLiteral,
  sign: 1 | -1,
): Result<JsonValue> {
  const value = sign * Number(literal.text);
  // JSON has no Infinity: JSON.stringify writes null for it.
  return Number.isFinite(value) ? success(value) : failure(reportResponseBody(node));
}

function readArray(node: ts.ArrayLiteralExpression): Result<JsonValue> {
  const items: JsonValue[] = [];
  for (const element of node.elements) {
    const item = readJson(element);
    if (!item.ok) return item;
    items.push(item.value);
  }
  return success(items);
}

function readObject(node: ts.ObjectLiteralExpression): Result<JsonValue> {
  const entries: [string, JsonValue][] = [];
  for (const property of node.properties) {
    if (!ts.isPropertyAssignment(property)) return failure(reportResponseBody(property));
    const name = property.name;
    if (!ts.isIdentifier(name) && !ts.isStringLiteral(name))
      return failure(reportResponseBody(name));
    // This key sets the prototype instead of a property, so the JSON does not contain it.
    if (name.text === "__proto__") return failure(reportResponseBody(name));
    const item = readJson(property.initializer);
    if (!item.ok) return item;
    entries.push([name.text, item.value]);
  }
  return success(Object.fromEntries(entries));
}
