import ts from "typescript";
import {
  type Condition,
  findKinds,
  type JsonValue,
  type Operand,
  type Value,
} from "../../models/index.js";
import {
  failure,
  reportResponseBody,
  reportUnclearField,
  type Result,
  success,
} from "../problems/index.js";
import { findConstantValue } from "./find-constant.js";
import type { FunctionScope } from "./function-scope.js";
import { readCondition } from "./read-condition.js";
import { readOperand } from "./read-operand.js";
import { findTextParts, joinFields, joinItems, joinText } from "./join-values.js";
import { unwrap } from "./unwrap.js";

/** Reads a value of literals and operands. The problem points at the part that is neither. */
export function readValue(expression: ts.Expression, scope: FunctionScope): Result<Value> {
  const node = unwrap(expression);
  const operand = readOperand(node, scope);
  if (operand) return operand;
  const constant = findConstantValue(node, scope);
  if (constant) return readValue(constant, scope);
  if (ts.isTemplateExpression(node)) return readTemplate(node, scope);
  if (ts.isArrayLiteralExpression(node)) return readArray(node, scope);
  if (ts.isObjectLiteralExpression(node)) return readObject(node, scope);
  const literal = findPlainLiteral(node);
  return literal === undefined
    ? readAnswer(node, scope)
    : success({ kind: "literal", value: literal });
}

/** Reads a condition that gives true or false. In JavaScript, `a && b` gives one of its sides. */
function readAnswer(node: ts.Expression, scope: FunctionScope): Result<Value> {
  const condition = readCondition(node, scope);
  if (condition.ok && isTrueOrFalse(condition.value)) {
    return success({ kind: "truth", condition: condition.value });
  }
  const isElsewhere = !condition.ok && condition.problem.cause !== undefined;
  return isElsewhere ? condition : failure(reportResponseBody(node));
}

function isTrueOrFalse(condition: Condition): boolean {
  if ("conditions" in condition) return condition.conditions.every(isTrueOrFalse);
  return condition.kind !== "filled";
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

function readTemplate(node: ts.TemplateExpression, scope: FunctionScope): Result<Value> {
  const parts: (string | Operand)[] = [node.head.text];
  for (const { expression, literal } of node.templateSpans) {
    const value = readValue(expression, scope);
    if (!value.ok) return value;
    const added = findTextParts(value.value);
    if (!added) return failure(reportResponseBody(expression));
    parts.push(...added, literal.text);
  }
  return success(joinText(parts));
}

function readArray(node: ts.ArrayLiteralExpression, scope: FunctionScope): Result<Value> {
  const items: Value[] = [];
  for (const element of node.elements) {
    const item = readValue(element, scope);
    if (!item.ok) return item;
    items.push(item.value);
  }
  return success(joinItems(items));
}

function readObject(node: ts.ObjectLiteralExpression, scope: FunctionScope): Result<Value> {
  const fields: [string, Value][] = [];
  for (const property of node.properties) {
    const field = findField(property);
    if (!field) return failure(reportResponseBody(property));
    const value = readValue(field.value, scope);
    if (!value.ok) return value;
    // A target with one empty value could not leave out one of them and send the other.
    const kinds = findKinds(value.value);
    if (kinds.includes("missing") && kinds.includes("null")) {
      return failure(reportUnclearField(property));
    }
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
