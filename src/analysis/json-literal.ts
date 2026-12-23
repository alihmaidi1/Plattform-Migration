import ts from "typescript";
import type { JsonValue } from "../models/route.js";

export type Evaluated = { ok: true; value: JsonValue } | { ok: false; node: ts.Node };

/** Evaluates a literal expression. Anything else is returned as the offending node. */
export function evaluateLiteral(node: ts.Expression): Evaluated {
  if (
    ts.isParenthesizedExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node)
  ) {
    return evaluateLiteral(node.expression);
  }
  if (ts.isStringLiteralLike(node)) return { ok: true, value: node.text };
  if (ts.isNumericLiteral(node)) return evaluateNumber(node, node, 1);
  if (
    ts.isPrefixUnaryExpression(node) &&
    node.operator === ts.SyntaxKind.MinusToken &&
    ts.isNumericLiteral(node.operand)
  ) {
    return evaluateNumber(node, node.operand, -1);
  }
  if (node.kind === ts.SyntaxKind.TrueKeyword) return { ok: true, value: true };
  if (node.kind === ts.SyntaxKind.FalseKeyword) return { ok: true, value: false };
  if (node.kind === ts.SyntaxKind.NullKeyword) return { ok: true, value: null };
  if (ts.isArrayLiteralExpression(node)) return evaluateArray(node);
  if (ts.isObjectLiteralExpression(node)) return evaluateObject(node);
  return { ok: false, node };
}

function evaluateNumber(node: ts.Expression, literal: ts.NumericLiteral, sign: 1 | -1): Evaluated {
  const value = sign * Number(literal.text);
  // JSON has no Infinity: JSON.stringify writes null for it.
  return Number.isFinite(value) ? { ok: true, value } : { ok: false, node };
}

function evaluateArray(node: ts.ArrayLiteralExpression): Evaluated {
  const items: JsonValue[] = [];
  for (const element of node.elements) {
    const item = evaluateLiteral(element);
    if (!item.ok) return item;
    items.push(item.value);
  }
  return { ok: true, value: items };
}

function evaluateObject(node: ts.ObjectLiteralExpression): Evaluated {
  const entries: [string, JsonValue][] = [];
  for (const property of node.properties) {
    if (!ts.isPropertyAssignment(property)) return { ok: false, node: property };
    const name = property.name;
    if (!ts.isIdentifier(name) && !ts.isStringLiteral(name)) return { ok: false, node: name };
    // This key sets the prototype instead of a property, so the JSON does not contain it.
    if (name.text === "__proto__") return { ok: false, node: name };
    const item = evaluateLiteral(property.initializer);
    if (!item.ok) return item;
    entries.push([name.text, item.value]);
  }
  return { ok: true, value: Object.fromEntries(entries) };
}
