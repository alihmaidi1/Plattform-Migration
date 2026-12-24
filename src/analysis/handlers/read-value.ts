import ts from "typescript";
import type { Input, JsonValue, Value } from "../../models/index.js";
import { failure, reportResponseBody, type Result, success } from "../problems/index.js";
import { findConstantValue } from "./find-constant.js";
import { findInput } from "./find-input.js";
import type { HandlerScope } from "./handler-scope.js";
import { findTextParts, joinFields, joinItems, joinText } from "./join-values.js";
import { unwrap } from "./unwrap.js";

/** Reads a value of literals and of the request. The problem points at the part that is neither. */
export function readValue(expression: ts.Expression, scope: HandlerScope): Result<Value> {
  const node = unwrap(expression);
  const input = findInput(node, scope);
  if (input) return success(input);
  const constant = findConstantValue(node, scope);
  if (constant) return readValue(constant, scope);
  if (ts.isTemplateExpression(node)) return readTemplate(node, scope);
  if (ts.isArrayLiteralExpression(node)) return readArray(node, scope);
  if (ts.isObjectLiteralExpression(node)) return readObject(node, scope);
  const literal = findPlainLiteral(node);
  return literal === undefined
    ? failure(reportResponseBody(node))
    : success({ kind: "literal", value: literal });
}

function findPlainLiteral(node: ts.Expression): JsonValue | undefined {
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isNumericLiteral(node)) return findNumber(node, 1);
  if (
    ts.isPrefixUnaryExpression(node) &&
    node.operator === ts.SyntaxKind.MinusToken &&
    ts.isNumericLiteral(node.operand)
  ) {
    return findNumber(node.operand, -1);
  }
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  return node.kind === ts.SyntaxKind.NullKeyword ? null : undefined;
}

function findNumber(literal: ts.NumericLiteral, sign: 1 | -1): number | undefined {
  const value = sign * Number(literal.text);
  // JSON has no Infinity: JSON.stringify writes null for it.
  return Number.isFinite(value) ? value : undefined;
}

function readTemplate(node: ts.TemplateExpression, scope: HandlerScope): Result<Value> {
  const parts: (string | Input)[] = [node.head.text];
  for (const { expression, literal } of node.templateSpans) {
    const value = readValue(expression, scope);
    if (!value.ok) return value;
    const added = findTextParts(value.value);
    if (!added) return failure(reportResponseBody(expression));
    parts.push(...added, literal.text);
  }
  return success(joinText(parts));
}

function readArray(node: ts.ArrayLiteralExpression, scope: HandlerScope): Result<Value> {
  const items: Value[] = [];
  for (const element of node.elements) {
    const item = readValue(element, scope);
    if (!item.ok) return item;
    items.push(item.value);
  }
  return success(joinItems(items));
}

function readObject(node: ts.ObjectLiteralExpression, scope: HandlerScope): Result<Value> {
  const fields: [string, Value][] = [];
  for (const property of node.properties) {
    const field = findField(property);
    if (!field) return failure(reportResponseBody(property));
    const value = readValue(field.value, scope);
    if (!value.ok) return value;
    fields.push([field.name, value.value]);
  }
  return success(joinFields(fields));
}

/** The parts of `name: value`, `"name": value` and `name`. */
function findField(
  property: ts.ObjectLiteralElementLike,
): { name: string; value: ts.Expression } | undefined {
  if (ts.isShorthandPropertyAssignment(property)) {
    return property.objectAssignmentInitializer
      ? undefined
      : { name: property.name.text, value: property.name };
  }
  if (!ts.isPropertyAssignment(property)) return;
  const { name, initializer } = property;
  if (!ts.isIdentifier(name) && !ts.isStringLiteral(name)) return;
  // This key sets the prototype instead of a property, so the JSON does not contain it.
  return name.text === "__proto__" ? undefined : { name: name.text, value: initializer };
}
