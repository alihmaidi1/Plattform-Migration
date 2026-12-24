import ts from "typescript";
import { isOnly, type Operand } from "../../models/index.js";
import { readCounter } from "../lists/index.js";
import { failure, reportListChange, requiredBy, type Result, success } from "../problems/index.js";
import { findPlainLiteral, findSumParts, isChangeable, unwrap } from "../syntax/index.js";
import type { FunctionScope } from "./function-scope.js";

/** Reads the name of a list or a counter, such as `students` and `nextId`. */
export function readStored(node: ts.Expression, scope: FunctionScope): Result<Operand> | undefined {
  const list = scope.readList(node, "read");
  if (list) return list.ok ? success({ kind: "stored", list: list.value }) : list;
  const counter = readCounter(node, scope.project);
  if (counter?.ok) return success({ kind: "counter", counter: counter.value });
  return counter && failure(requiredBy(counter.problem, node));
}

/** Reads `nextId++` and `++nextId`. */
export function readNextNumber(
  node: ts.Expression,
  scope: FunctionScope,
): Result<Operand> | undefined {
  if (!ts.isPrefixUnaryExpression(node) && !ts.isPostfixUnaryExpression(node)) return;
  if (node.operator !== ts.SyntaxKind.PlusPlusToken) return;
  if (!isChangeable(node.operand, scope.project.checker)) return;
  const counted = readStored(node.operand, scope);
  if (!counted?.ok || counted.value.kind !== "counter") return counted?.ok ? undefined : counted;
  const gives = ts.isPostfixUnaryExpression(node) ? "before" : "after";
  return success({ kind: "next", counter: counted.value.counter, gives });
}

/** Reads `students[index]`, and `students.splice(index, 1)[0]`, which also takes the item out. */
export function readItemAt(node: ts.Expression, scope: FunctionScope): Result<Operand> | undefined {
  if (!ts.isElementAccessExpression(node) || node.questionDotToken) return;
  const place = unwrap(node.argumentExpression);
  const taken = isZero(place) ? readTake(unwrap(node.expression), scope) : undefined;
  if (taken) return taken;
  const list = scope.readOperand(node.expression, scope);
  if (!list?.ok) return list;
  const index = readIndex(place, scope);
  if (!index?.ok) return index;
  return isOnly(list.value, "items")
    ? success({ kind: "at", in: list.value, index: index.value })
    : undefined;
}

function isZero(node: ts.Expression): boolean {
  return ts.isNumericLiteral(node) && node.text === "0";
}

/** Reads `students.splice(index, 1)`. In the source it gives a list with the one item. */
export function readTake(node: ts.Expression, scope: FunctionScope): Result<Operand> | undefined {
  if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return;
  const { expression, name } = node.expression;
  const [index, count, extra] = node.arguments;
  if (name.text !== "splice" || node.questionDotToken || node.expression.questionDotToken) return;
  const from = scope.readOperand(expression, scope);
  if (!from?.ok) return from;
  if (!isOnly(from.value, "items")) return;
  const isOne = count !== undefined && findPlainLiteral(unwrap(count)) === 1;
  const place = index && isOne && !extra ? readIndex(index, scope) : undefined;
  if (!place) return failure(reportListChange(node));
  return place.ok ? success({ kind: "take", in: from.value, index: place.value }) : place;
}

/** Reads a place in a list, which has to be a number. A text such as "1" would be one too. */
export function readIndex(node: ts.Expression, scope: FunctionScope): Result<Operand> | undefined {
  const index = readSum(node, scope) ?? scope.readOperand(node, scope);
  return index?.ok && !isOnly(index.value, "number") ? undefined : index;
}

/** Reads `students.length + 1` and `last.id + 1`, which make a new ID or find the last place. */
export function readSum(
  expression: ts.Expression,
  scope: FunctionScope,
): Result<Operand> | undefined {
  const parts = findSumParts(unwrap(expression));
  if (!parts) return;
  const of = scope.readOperand(parts.of, scope);
  if (!of?.ok) return of;
  // With a text, + joins.
  return isOnly(of.value, "number")
    ? success({ kind: "sum", of: of.value, add: parts.add })
    : undefined;
}
