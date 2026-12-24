import ts from "typescript";
import type { JsonValue } from "../../models/index.js";
import { findPlainKey, findPlainLiteral, unwrap } from "../syntax/index.js";

/** The value of a literal that holds only literals. Nothing for any other code. */
export function readLiteral(expression: ts.Expression): JsonValue | undefined {
  const node = unwrap(expression);
  if (ts.isArrayLiteralExpression(node)) {
    const items = node.elements.map(readLiteral);
    return items.every((item) => item !== undefined) ? items : undefined;
  }
  return ts.isObjectLiteralExpression(node) ? readRecord(node) : findPlainLiteral(node);
}

export function readRecord(
  node: ts.ObjectLiteralExpression,
): Record<string, JsonValue> | undefined {
  const fields: [string, JsonValue][] = [];
  for (const property of node.properties) {
    if (!ts.isPropertyAssignment(property)) return;
    const name = findPlainKey(property);
    const value = readLiteral(property.initializer);
    if (name === undefined || value === undefined) return;
    fields.push([name, value]);
  }
  return Object.fromEntries(fields);
}
