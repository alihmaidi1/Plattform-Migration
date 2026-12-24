import ts from "typescript";
import {
  type FunctionCall,
  isRequestLike,
  type NamedValue,
  type Operand,
} from "../../models/index.js";
import { findSymbol } from "../express/index.js";
import { createField } from "./create-field.js";
import {
  failure,
  reportArgument,
  reportArgumentCount,
  reportBodyWithoutParser,
  requiredBy,
  type Result,
  success,
} from "../problems/index.js";
import { findConstant, findConstantValue } from "./find-constant.js";
import { findFunction } from "./find-function.js";
import { findAccessedName, findInput, findTakenInput } from "./find-input.js";
import type { FunctionScope } from "./function-scope.js";
import { unwrap } from "./unwrap.js";

/**
 * Reads a value of the request, a parameter, the result of a function of the project, or a field
 * of one of them, also through a constant. Nothing for any other expression.
 */
export function readOperand(
  expression: ts.Expression,
  scope: FunctionScope,
): Result<Operand> | undefined {
  const node = unwrap(expression);
  const constant = findConstant(node, scope);
  if (constant) return readConstant(constant, scope);
  if (ts.isCallExpression(node)) return readCall(node, scope);
  const operand = findParameter(node, scope) ?? findInput(node, scope);
  if (!operand) return readField(node, scope);
  const isUnreadBody = operand.kind === "input" && operand.from === "body" && !scope.hasBody;
  return isUnreadBody ? failure(reportBodyWithoutParser(node)) : success(operand);
}

function readConstant(
  constant: ts.VariableDeclaration | ts.BindingElement,
  scope: FunctionScope,
): Result<Operand> | undefined {
  const kept = scope.kept.get(constant);
  if (kept) return success(kept);
  if (ts.isVariableDeclaration(constant)) {
    return constant.initializer && readOperand(constant.initializer, scope);
  }
  const input = findTakenInput(constant, scope);
  return input && success(input);
}

/** Reads `body.name`, `body["name"]` and `body?.name`. */
function readField(node: ts.Expression, scope: FunctionScope): Result<Operand> | undefined {
  const access = findAccessedName(node);
  if (!access) return;
  const target = readOperand(access.target, scope);
  if (!target?.ok) return target;
  const isOptional = "questionDotToken" in node && node.questionDotToken !== undefined;
  // In a?.b.c, a missing `a` also skips `.c`.
  if (ts.isOptionalChain(node) && !isOptional) return;
  const field = createField(target.value, access.text, isOptional ? "missing" : "fails");
  return field && success(field);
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
  const called = scope.readFunction(found, values);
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
