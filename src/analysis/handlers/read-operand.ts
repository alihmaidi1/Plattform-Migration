import ts from "typescript";
import {
  type FunctionCall,
  isOnly,
  isRequestLike,
  type NamedValue,
  type Operand,
} from "../../models/index.js";
import { findSymbol } from "../express/index.js";
import { findMember } from "./find-member.js";
import { findConversion } from "./find-conversion.js";
import {
  failure,
  reportArgument,
  reportArgumentCount,
  reportBodyWithoutParser,
  requiredBy,
  type Result,
  success,
} from "../problems/index.js";
import { unwrap } from "../syntax/index.js";
import { findConstant, findConstantValue } from "./find-constant.js";
import { findFunction } from "./find-function.js";
import { findAccessedName, findInput, findTakenInput } from "./find-input.js";
import type { FunctionScope } from "./function-scope.js";
import { readSearch } from "./read-search.js";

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
  const conversion = findConversion(node, scope.project.checker);
  if (conversion) return readConversion(conversion, scope);
  if (ts.isCallExpression(node)) return readCall(node, scope) ?? readMethod(node, scope);
  const operand = findParameter(node, scope) ?? findInput(node, scope);
  if (!operand) return readStored(node, scope) ?? readField(node, scope);
  const isUnreadBody = operand.kind === "input" && operand.from === "body" && !scope.hasBody;
  return isUnreadBody ? failure(reportBodyWithoutParser(node)) : success(operand);
}

/** Reads the name of a list, such as `students`. */
function readStored(node: ts.Expression, scope: FunctionScope): Result<Operand> | undefined {
  const list = scope.readList(node);
  return list?.ok ? success({ kind: "stored", list: list.value }) : list;
}

/** Reads a method of a list, such as `students.find(...)`. */
function readMethod(node: ts.CallExpression, scope: FunctionScope): Result<Operand> | undefined {
  const { expression: callee, questionDotToken } = node;
  if (questionDotToken || !ts.isPropertyAccessExpression(callee)) return;
  const target = callee.questionDotToken ? undefined : readOperand(callee.expression, scope);
  return target?.ok ? readSearch(target.value, node, scope) : target;
}

function readConversion(
  { from, reads }: NonNullable<ReturnType<typeof findConversion>>,
  scope: FunctionScope,
): Result<Operand> | undefined {
  const operand = readOperand(from, scope);
  if (!operand?.ok) return operand;
  // JSON can hold a list or an object, which JavaScript turns into a text first.
  const isText = isOnly(operand.value, "text", "texts", "missing");
  return isText ? success({ kind: "conversion", of: operand.value, reads }) : undefined;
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
  const field = findMember(target.value, access.text, isOptional ? "missing" : "fails");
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
    return canBeGiven(operand.value) ? operand : failure(reportArgument(argument));
  }
  const text = unwrap(findConstantValue(unwrap(argument), scope) ?? argument);
  return ts.isStringLiteralLike(text) ? success(text.text) : failure(reportArgument(argument));
}

/** An item or a list has a C# type of its own, so a parameter for it can hold nothing else. */
function canBeGiven(value: Operand): boolean {
  return (
    isRequestLike(value) ||
    isOnly(value, "number") ||
    isOnly(value, "item", "missing") ||
    isOnly(value, "items")
  );
}
