import ts from "typescript";
import { isOnly, type NamedValue, type Operand } from "../../models/index.js";
import { findSymbol } from "../express/index.js";
import { findMember } from "./find-member.js";
import { findConversion } from "./find-conversion.js";
import { failure, reportBodyWithoutParser, type Result, success } from "../problems/index.js";
import { unwrap } from "../syntax/index.js";
import { findConstant } from "./find-constant.js";
import { readCall } from "./read-call.js";
import { findAccessedName, findInput, findTakenInput } from "./find-input.js";
import type { FunctionScope } from "./function-scope.js";
import { readItemAt, readNextNumber, readStored } from "./read-list-value.js";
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
  const next = readNextNumber(node, scope);
  if (next) return next;
  if (ts.isCallExpression(node)) return readCall(node, scope) ?? readMethod(node, scope);
  const operand = findParameter(node, scope) ?? findInput(node, scope);
  if (!operand) return readStored(node, scope) ?? readField(node, scope) ?? readItemAt(node, scope);
  const isUnreadBody = operand.kind === "input" && operand.from === "body" && !scope.hasBody;
  return isUnreadBody ? failure(reportBodyWithoutParser(node)) : success(operand);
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
  return field && success(applyChecks(field, scope));
}

/** A check of `req.body.name` counts for each later use of it, as for a constant. */
export function applyChecks(field: Operand, { checked }: FunctionScope): Operand {
  if (field.kind !== "property" || field.of.kind !== "input") return field;
  return { ...field, ...checked.get(field.name) };
}

function findParameter(
  node: ts.Expression,
  { parameters, project }: FunctionScope,
): NamedValue | undefined {
  const symbol = ts.isIdentifier(node) ? findSymbol(node, project.checker) : undefined;
  return symbol && parameters.get(symbol);
}
