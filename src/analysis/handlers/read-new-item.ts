import ts from "typescript";
import {
  findKinds,
  findList,
  isOnly,
  type ListModel,
  mayBeNaN,
  type NewItem,
  type Operand,
  type Value,
  type ValueKind,
} from "../../models/index.js";
import type { Written } from "../lists/index.js";
import {
  failure,
  reportFieldValue,
  reportNewItem,
  type Result,
  success,
} from "../problems/index.js";
import { findNodes } from "../project/index.js";
import { findPlainKey, unwrap } from "../syntax/index.js";
import { findConstant } from "./find-constant.js";
import type { FunctionScope } from "./function-scope.js";
import { readSum } from "./read-list-value.js";
import { readOperand } from "./read-operand.js";
import { readValue } from "./read-value.js";

/** Reads what goes into a list: `{ id: 1, name }`, or an item that has a name already. */
export function readItem(
  expression: ts.Expression,
  list: ListModel,
  scope: FunctionScope,
): Result<Operand | NewItem> {
  const node = unwrap(expression);
  if (ts.isObjectLiteralExpression(node)) return readNewItem(node, list, scope);
  const operand = readOperand(node, scope);
  if (operand && !operand.ok) return operand;
  const isItem = operand && isOnly(operand.value, "item") && findList(operand.value) === list;
  return isItem ? operand : failure(reportNewItem(node));
}

/** Reads `const student = { ... }` when the function puts `student` into a list. */
export function readAddedItem(
  declaration: ts.VariableDeclaration,
  scope: FunctionScope,
): Result<NewItem> | undefined {
  const record = declaration.initializer && unwrap(declaration.initializer);
  if (!record || !ts.isObjectLiteralExpression(record)) return;
  for (const node of findNodes(scope.owner, ts.isExpression)) {
    const target = findTarget(node, declaration, scope);
    const list = target && readTargetList(target, scope);
    if (list) return list.ok ? readNewItem(record, list.value, scope) : list;
  }
  return undefined;
}

/** The list of `students.push(student)` and `students[index] = student`. */
function findTarget(
  node: ts.Node,
  declaration: ts.VariableDeclaration,
  scope: FunctionScope,
): ts.Expression | undefined {
  const isAdded = (item: ts.Expression | undefined) =>
    item !== undefined && findConstant(unwrap(item), scope) === declaration;
  if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
    const { expression, name } = node.expression;
    return name.text === "push" && isAdded(node.arguments[0]) ? expression : undefined;
  }
  if (!ts.isBinaryExpression(node) || !ts.isElementAccessExpression(node.left)) return;
  const isAssigned = node.operatorToken.kind === ts.SyntaxKind.EqualsToken && isAdded(node.right);
  return isAssigned ? node.left.expression : undefined;
}

/** The list that a change is for. It may still be empty, because the change adds its first item. */
export function readTargetList(
  target: ts.Expression,
  scope: FunctionScope,
): Result<ListModel> | undefined {
  const stored = scope.readList(unwrap(target), "add");
  if (stored) return stored;
  const operand = readOperand(target, scope);
  if (!operand?.ok) return operand;
  const list = isOnly(operand.value, "items") ? findList(operand.value) : undefined;
  return list && success(list);
}

function readNewItem(
  node: ts.ObjectLiteralExpression,
  list: ListModel,
  scope: FunctionScope,
): Result<NewItem> {
  const fields: [string, Value][] = [];
  for (const property of node.properties) {
    const field = findField(property);
    if (!field) return failure(reportNewItem(property));
    const known = list.fields.find(({ name }) => name === field.name);
    const value = readFieldValue(field.value, known?.can ?? [], scope);
    if (!value.ok) return value;
    fields.push([field.name, value.value]);
  }
  // C# would not compile a name that is given twice.
  const names = new Set(fields.map(([name]) => name));
  if (names.size < fields.length) return failure(reportNewItem(node));
  const written = new Map(fields.map(([name, value]) => [name, findWritten(value)]));
  scope.addWrite(list, { what: "items", fields: written }, node);
  return success({ kind: "new-item", list, fields: Object.fromEntries(fields) });
}

/** The parts of `name: value` and `name`. Not those of `...rest`, whose fields nobody knows. */
function findField(
  property: ts.ObjectLiteralElementLike,
): { name: string; value: ts.Expression } | undefined {
  if (ts.isShorthandPropertyAssignment(property)) {
    return { name: property.name.text, value: property.name };
  }
  const name = ts.isPropertyAssignment(property) ? findPlainKey(property) : undefined;
  return name !== undefined && ts.isPropertyAssignment(property)
    ? { name, value: property.initializer }
    : undefined;
}

/** What the list has to allow for in a field that gets this value. */
export function findWritten(value: Value): Written {
  return { can: findKinds(value), mayBeNaN: mayBeNaN(value) };
}

/** Reads a value for a field that can be all of these. */
export function readFieldValue(
  expression: ts.Expression,
  can: readonly ValueKind[],
  scope: FunctionScope,
): Result<Value> {
  const value = readSum(expression, scope) ?? readValue(expression, scope);
  if (!value.ok) return value;
  const kinds = findKinds(value.value);
  const isItem = kinds.includes("item") || kinds.includes("items");
  // A field for JSON keeps null apart from missing, and a null of a function has lost its name.
  const isUnclear =
    kinds.includes("null") &&
    (kinds.includes("missing") || (can.includes("json") && value.value.kind !== "literal"));
  return isItem || isUnclear ? failure(reportFieldValue(expression)) : value;
}
