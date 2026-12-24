import ts from "typescript";
import { type Condition, findKinds, isOnly, mayBeNaN, type Operand } from "../../models/index.js";
import { failure, reportCondition, type Result, success } from "../problems/index.js";
import { isGlobal, unwrap } from "../syntax/index.js";
import { findConstantValue } from "./find-constant.js";
import type { FunctionScope } from "./function-scope.js";
import { readComparison } from "./read-comparison.js";
import { readOperand } from "./read-operand.js";

/** Reads a condition on values that are known only when the project runs. */
export function readCondition(expression: ts.Expression, scope: FunctionScope): Result<Condition> {
  const node = unwrap(expression);
  const operand = readOperand(node, scope);
  if (operand) return operand.ok ? readTruth(operand.value, node) : operand;
  const constant = findConstantValue(node, scope);
  if (constant) return readCondition(constant, scope);
  const nanCheck = findNaNCheck(node, scope);
  if (nanCheck) return nanCheck;
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) {
    return negate(readCondition(node.operand, scope));
  }
  return ts.isBinaryExpression(node) ? readBinary(node, scope) : failure(reportCondition(node));
}

/** What `if (value)` asks. */
function readTruth(input: Operand, node: ts.Expression): Result<Condition> {
  if (isOnly(input, "boolean")) return success({ kind: "true", input });
  // The values that count as no differ by type, and a target may keep these types apart.
  const isMixed = findKinds(input).some((kind) => kind === "number" || kind === "boolean");
  return !isMixed || isOptionalScalar(input)
    ? success({ kind: "filled", input })
    : failure(reportCondition(node));
}

/** True for a number or an answer that can be missing. NaN counts as no as well. */
function isOptionalScalar(input: Operand): boolean {
  if (isOnly(input, "boolean", "missing", "null")) return true;
  const isNumber = isOnly(input, "number", "missing", "null") && !isOnly(input, "number");
  return isNumber && !mayBeNaN(input);
}

/** Reads `isNaN(number)` and `Number.isNaN(number)`. */
function findNaNCheck(node: ts.Expression, scope: FunctionScope): Result<Condition> | undefined {
  if (!ts.isCallExpression(node) || node.questionDotToken) return;
  const { expression: callee } = node;
  const { checker } = scope.project;
  const isMethod =
    ts.isPropertyAccessExpression(callee) &&
    callee.name.text === "isNaN" &&
    isGlobal(callee.expression, "Number", checker);
  const [argument, extra] = node.arguments;
  if ((!isMethod && !isGlobal(callee, "isNaN", checker)) || !argument || extra) return;
  const input = readOperand(argument, scope);
  if (input && !input.ok) return input;
  return input && isOnly(input.value, "number")
    ? success({ kind: "no-number", input: input.value })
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
