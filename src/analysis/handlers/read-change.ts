import { isDeepStrictEqual } from "node:util";
import ts from "typescript";
import {
  changesData,
  findKinds,
  findList,
  isOnly,
  type ListModel,
  type Operand,
  type Step,
} from "../../models/index.js";
import { failure, reportListChange, type Result, success } from "../problems/index.js";
import { findPlainLiteral, isChangeable, unwrap } from "../syntax/index.js";
import { findConstantValue } from "./find-constant.js";
import type { FunctionScope } from "./function-scope.js";
import { findWritten, readFieldValue, readItem, readTargetList } from "./read-new-item.js";
import { readIndex, readTake } from "./read-list-value.js";
import { readOperand } from "./read-operand.js";

/** Reads a statement that changes a list or a counter. Nothing for any other statement. */
export function readChange(
  expression: ts.Expression,
  scope: FunctionScope,
): Result<Step> | undefined {
  const node = unwrap(expression);
  if (ts.isBinaryExpression(node)) return readAssignment(node, scope);
  return readPush(node, scope) ?? readRun(node, scope);
}

/** Reads `students.push(student)`. */
function readPush(node: ts.Expression, scope: FunctionScope): Result<Step> | undefined {
  if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return;
  const { expression: target, name } = node.expression;
  if (name.text !== "push" || node.questionDotToken || node.expression.questionDotToken) return;
  const list = readTargetList(target, scope);
  if (!list?.ok) return list;
  const [argument, second] = node.arguments;
  if (!argument || second) return failure(reportListChange(node));
  const item = readItem(argument, list.value, scope);
  if (!item.ok) return item;
  return success({ kind: "add", to: readListOperand(target, list.value, scope), item: item.value });
}

/** The list as an operand. One that is still empty can only be the stored list itself. */
function readListOperand(target: ts.Expression, list: ListModel, scope: FunctionScope): Operand {
  const operand = readOperand(target, scope);
  return operand?.ok ? operand.value : { kind: "stored", list };
}

/** Reads `nextId++`, `students.splice(index, 1)` and a function that changes a list. */
function readRun(node: ts.Expression, scope: FunctionScope): Result<Step> | undefined {
  const taken = readTake(node, scope);
  if (taken && !taken.ok) return taken;
  const value = taken ?? readOperand(node, scope);
  // A problem inside a called function says more than that the statement is not supported.
  if (!value?.ok) return value?.problem.cause ? value : undefined;
  const step: Step = { kind: "run", value: value.value };
  // Without a change, the statement does nothing, and is probably a mistake.
  return changesData([step]) ? success(step) : undefined;
}

function readAssignment(node: ts.BinaryExpression, scope: FunctionScope): Result<Step> | undefined {
  const { left, right, operatorToken } = node;
  const target = unwrap(left);
  if (operatorToken.kind === ts.SyntaxKind.PlusEqualsToken) return readCount(target, right, scope);
  if (operatorToken.kind !== ts.SyntaxKind.EqualsToken) return;
  if (ts.isPropertyAccessExpression(target)) return readSet(target, right, scope);
  if (ts.isElementAccessExpression(target)) return readPut(target, right, scope);
  return ts.isIdentifier(target) ? readReplace(target, right, scope) : undefined;
}

/** Reads `nextId += 1`. */
function readCount(
  target: ts.Expression,
  right: ts.Expression,
  scope: FunctionScope,
): Result<Step> | undefined {
  const counted = readOperand(target, scope);
  if (!counted?.ok) return counted;
  if (counted.value.kind !== "counter" || !isChangeable(target, scope.project.checker)) return;
  if (findPlainLiteral(unwrap(right)) !== 1) return;
  const { counter } = counted.value;
  return success({ kind: "run", value: { kind: "next", counter, gives: "after" } });
}

/** Reads `student.name = value`. */
function readSet(
  target: ts.PropertyAccessExpression,
  right: ts.Expression,
  scope: FunctionScope,
): Result<Step> | undefined {
  const of = readOperand(target.expression, scope);
  if (!of?.ok) return of;
  const list = findList(of.value);
  if (!list) return;
  const isItem = findKinds(of.value).includes("item") && isOnly(of.value, "item", "missing");
  if (!isItem || target.name.text === "__proto__") return failure(reportListChange(target));
  const name = target.name.text;
  const can = list.fields.find((field) => field.name === name)?.can ?? [];
  const value = readFieldValue(right, can, scope);
  if (!value.ok) return value;
  const written = new Map([[name, findWritten(value.value)]]);
  scope.addWrite(list, { what: "fields", fields: written }, target);
  return success({ kind: "set", of: of.value, name, value: value.value, can });
}

/** Reads `students[index] = student`. */
function readPut(
  target: ts.ElementAccessExpression,
  right: ts.Expression,
  scope: FunctionScope,
): Result<Step> | undefined {
  const list = readTargetList(target.expression, scope);
  if (!list?.ok) return list;
  const index = readIndex(target.argumentExpression, scope);
  if (index && !index.ok) return index;
  // Any other number could lie behind the end, where JavaScript leaves a gap.
  const place = readListOperand(target.expression, list.value, scope);
  if (!index || !isPositionIn(place, target.argumentExpression, scope)) {
    return failure(reportListChange(target));
  }
  const item = readItem(right, list.value, scope);
  if (!item.ok) return item;
  return success({ kind: "put", in: place, index: index.value, item: item.value });
}

/** True for a constant that holds the result of `findIndex` on the same list. */
function isPositionIn(place: Operand, node: ts.Expression, scope: FunctionScope): boolean {
  const value = findConstantValue(unwrap(node), scope);
  const found = value && readOperand(value, scope);
  if (!found?.ok || found.value.kind !== "search" || found.value.wanted !== "position")
    return false;
  return isDeepStrictEqual(found.value.in, place);
}

/** Reads `students = students.filter(...)`. */
function readReplace(
  target: ts.Identifier,
  right: ts.Expression,
  scope: FunctionScope,
): Result<Step> | undefined {
  const list = scope.readList(target, "read");
  if (!list?.ok) return list;
  if (!isChangeable(target, scope.project.checker)) return failure(reportListChange(target));
  const by = readOperand(right, scope);
  if (by && !by.ok) return by;
  const isSame = by && isOnly(by.value, "items") && findList(by.value) === list.value;
  return isSame
    ? success({ kind: "replace", list: list.value, by: by.value })
    : failure(reportListChange(target));
}
