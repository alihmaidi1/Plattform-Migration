import type ts from "typescript";
import {
  type FunctionCall,
  isOnly,
  isRequestLike,
  mayBeMissing,
  type Value,
} from "../../models/index.js";
import {
  failure,
  reportAnswerUse,
  reportArgument,
  reportArgumentCount,
  reportMissingPathValue,
  requiredBy,
  type Result,
  success,
} from "../problems/index.js";
import { findPlainLiteral, unwrap } from "../syntax/index.js";
import { findConstantValue } from "./find-constant.js";
import { findFunction, type FoundFunction } from "./find-function.js";
import { findMissingPathValue } from "./find-missing-path-value.js";
import type { ArgumentRole, FunctionScope, GivenArguments } from "./function-scope.js";

/** Reads one argument that is a value. Nothing for one that cannot be given to a function. */
export type ArgumentReader = (
  argument: ts.Expression,
  scope: FunctionScope,
) => Result<Value> | undefined;

/** Reads a call of a function that computes a value, such as `isKnown(id)`. */
export function readCall(
  node: ts.CallExpression,
  scope: FunctionScope,
): Result<FunctionCall> | undefined {
  const found = findFunction(node.expression, scope.project);
  if (!found) return;
  return getsResponse(node, scope)
    ? failure(reportAnswerUse(node))
    : readCallOf(found, node, scope, readSimpleArgument);
}

export function getsResponse(node: ts.CallExpression, scope: FunctionScope): boolean {
  return node.arguments.some((argument) => findRole(argument, scope) === "response");
}

export function readCallOf(
  found: FoundFunction,
  node: ts.CallExpression,
  scope: FunctionScope,
  readArgument: ArgumentReader,
): Result<FunctionCall> {
  if (node.arguments.length !== found.node.parameters.length) {
    return failure(reportArgumentCount(node));
  }
  const given = readArguments(node, scope, readArgument);
  if (!given.ok) return given;
  const called = scope.readFunction(found, given.value);
  if (!called.ok) return failure(requiredBy(called.problem, node));
  const { pathParameters } = scope;
  const missing =
    pathParameters === "any" ? undefined : findMissingPathValue(called.value, pathParameters);
  if (missing !== undefined) return failure(reportMissingPathValue(node, missing));
  return success({ kind: "call", function: called.value, arguments: given.value.values });
}

function readArguments(
  node: ts.CallExpression,
  scope: FunctionScope,
  readArgument: ArgumentReader,
): Result<GivenArguments> {
  const values: Value[] = [];
  const roles: ArgumentRole[] = [];
  for (const argument of node.arguments) {
    const role = findRole(argument, scope);
    // One value under two names is nothing that a project needs.
    if (role !== "value" && roles.includes(role)) return failure(reportArgument(argument));
    roles.push(role);
    if (role !== "value") continue;
    const value = readArgument(argument, scope) ?? failure(reportArgument(argument));
    if (!value.ok) return value;
    if (!canBeGiven(value.value)) return failure(reportArgument(argument));
    values.push(value.value);
  }
  return success({ roles, values });
}

function findRole(
  argument: ts.Expression,
  { request, response, project }: FunctionScope,
): ArgumentRole {
  const symbol = project.checker.getSymbolAtLocation(unwrap(argument));
  if (symbol && symbol === request) return "request";
  return symbol && symbol === response ? "response" : "value";
}

/** Reads an operand, or a text or number that stands in the code. */
function readSimpleArgument(
  argument: ts.Expression,
  scope: FunctionScope,
): Result<Value> | undefined {
  const operand = scope.readOperand(argument, scope);
  if (operand) return operand;
  const node = unwrap(findConstantValue(unwrap(argument), scope) ?? argument);
  const value = findPlainLiteral(node);
  const isSimple = typeof value === "string" || typeof value === "number";
  return isSimple ? success({ kind: "literal", value }) : undefined;
}

/** An item or a list has a C# type of its own, so a parameter for it can hold nothing else. */
function canBeGiven(value: Value): boolean {
  return (
    isRequestLike(value) ||
    isOnly(value, "number", "missing") ||
    // A field of the body, which a function can check.
    (isOnly(value, "boolean", "missing") && mayBeMissing(value)) ||
    isOnly(value, "object") ||
    isOnly(value, "item", "missing") ||
    isOnly(value, "items")
  );
}
