import ts from "typescript";
import {
  findKinds,
  type FunctionCall,
  isRequestLike,
  type NamedValue,
  type Operand,
} from "../../models/index.js";
import { findSymbol } from "../express/index.js";
import {
  failure,
  reportArgument,
  reportArgumentCount,
  requiredBy,
  type Result,
  success,
} from "../problems/index.js";
import { findConstant, findConstantValue } from "./find-constant.js";
import { findFunction } from "./find-function.js";
import { findInput, findTakenInput } from "./find-input.js";
import type { FunctionScope } from "./function-scope.js";
import { nameResult } from "./name-result.js";
import { unwrap } from "./unwrap.js";

/**
 * Reads a value of the request, a parameter, or the result of a function of the project, also
 * through a constant. Nothing for any other expression.
 */
export function readOperand(
  expression: ts.Expression,
  scope: FunctionScope,
): Result<Operand> | undefined {
  const node = unwrap(expression);
  const constant = findConstant(node, scope);
  if (constant && ts.isVariableDeclaration(constant)) return readStoredOperand(constant, scope);
  if (ts.isCallExpression(node)) return readCall(node, scope);
  const operand = constant
    ? findTakenInput(constant, scope)
    : (findParameter(node, scope) ?? findInput(node, scope));
  return operand && success(operand);
}

function readStoredOperand(
  constant: ts.VariableDeclaration,
  scope: FunctionScope,
): Result<Operand> | undefined {
  const operand = constant.initializer && readOperand(constant.initializer, scope);
  if (!operand?.ok || operand.value.kind !== "call") return operand;
  const can = findKinds(operand.value);
  return success({ kind: "named", name: nameResult(constant, scope), can });
}

function findParameter(
  node: ts.Expression,
  { parameters, project }: FunctionScope,
): NamedValue | undefined {
  const symbol = ts.isIdentifier(node) ? findSymbol(node, project.checker) : undefined;
  return symbol && parameters.get(symbol);
}

function readCall(node: ts.CallExpression, scope: FunctionScope): Result<FunctionCall> | undefined {
  const found = findFunction(node.expression, scope.project);
  if (!found) return;
  if (node.arguments.length !== found.node.parameters.length) {
    return failure(reportArgumentCount(node));
  }
  const values: FunctionCall["arguments"] = [];
  for (const argument of node.arguments) {
    const value = readArgument(argument, scope);
    if (!value.ok) return value;
    values.push(value.value);
  }
  const called = scope.readFunction(found);
  return called.ok
    ? success({ kind: "call", function: called.value, arguments: values })
    : failure(requiredBy(called.problem, node));
}

function readArgument(argument: ts.Expression, scope: FunctionScope): Result<string | Operand> {
  const operand = readOperand(argument, scope);
  if (operand) {
    if (!operand.ok) return operand;
    return isRequestLike(operand.value) ? operand : failure(reportArgument(argument));
  }
  const text = unwrap(findConstantValue(unwrap(argument), scope) ?? argument);
  return ts.isStringLiteralLike(text) ? success(text.text) : failure(reportArgument(argument));
}
