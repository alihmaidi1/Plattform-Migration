import ts from "typescript";
import { mayBeMissing, type Step } from "../../models/index.js";
import { failure, reportMissingBody, type Result, success } from "../problems/index.js";
import { findPlainLiteral, unwrap } from "../syntax/index.js";
import type { FunctionScope } from "./function-scope.js";
import { readAnswerCall } from "./read-answer-call.js";
import { reportCode } from "./report-code.js";
import { readStatus } from "./read-status.js";
import { readValue } from "./read-value.js";

interface ResponseCall {
  /** Missing when the handler does not set a status. */
  status: ts.Expression | undefined;
  body: ts.Expression;
}

/**
 * Reads `res.json(body)`, `res.status(status).json(body)`, `next()` or a function that answers, such
 * as `sendNotFound(res)`.
 */
export function readResponse(expression: ts.Expression, scope: FunctionScope): Result<Step> {
  if (isNextCall(expression, scope)) return success({ kind: "pass" });
  if (isEmptyResponse(expression, scope)) return success(NO_CONTENT);
  const answer = readAnswerCall(expression, scope);
  if (answer) return answer;
  const call = findResponseCall(expression, scope);
  if (!call) return failure(reportCode(expression, scope));

  const status = readStatus(call.status, scope);
  if (!status.ok) return status;
  const body = readValue(call.body, scope);
  if (!body.ok) return body;
  // Express sends no JSON at all for a missing value.
  if (mayBeMissing(body.value)) {
    return failure(reportMissingBody(call.body));
  }
  return success({ kind: "respond", status: status.value, body: body.value });
}

/** `next(error)` and `next("route")` do something else. */
function isNextCall(expression: ts.Expression, { next, project }: FunctionScope): boolean {
  const node = unwrap(expression);
  if (!next || !ts.isCallExpression(node) || node.arguments.length > 0) return false;
  return project.checker.getSymbolAtLocation(node.expression) === next;
}

function findResponseCall(
  expression: ts.Expression,
  scope: FunctionScope,
): ResponseCall | undefined {
  const json = findMethodCall(expression, "json");
  if (!json) return;
  if (isResponse(json.target, scope)) return { status: undefined, body: json.argument };
  const status = findMethodCall(json.target, "status");
  return status && isResponse(status.target, scope)
    ? { status: status.argument, body: json.argument }
    : undefined;
}

const NO_CONTENT: Step = { kind: "respond", status: 204, body: { kind: "nothing" } };

/** Reads `res.status(204).send()`, `res.status(204).end()` and `res.sendStatus(204)`. */
function isEmptyResponse(expression: ts.Expression, scope: FunctionScope): boolean {
  const node = unwrap(expression);
  const whole = findMethodCall(node, "sendStatus");
  if (whole) return isResponse(whole.target, scope) && is204(whole.argument);
  if (!ts.isCallExpression(node) || node.arguments.length > 0) return false;
  const { expression: callee } = node;
  if (!ts.isPropertyAccessExpression(callee) || !["send", "end"].includes(callee.name.text)) {
    return false;
  }
  const status = findMethodCall(callee.expression, "status");
  return status !== undefined && isResponse(status.target, scope) && is204(status.argument);
}

function is204(status: ts.Expression): boolean {
  return findPlainLiteral(unwrap(status)) === 204;
}

function isResponse(node: ts.Expression, { response, project }: FunctionScope): boolean {
  if (!response || !ts.isIdentifier(node)) return false;
  return project.checker.getSymbolAtLocation(node) === response;
}

/** Splits a call with one argument, such as `res.json(body)`, into its parts. */
function findMethodCall(
  node: ts.Expression,
  method: string,
): { target: ts.Expression; argument: ts.Expression } | undefined {
  if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return;
  const [argument, second] = node.arguments;
  if (node.expression.name.text !== method || !argument || second) return;
  return { target: node.expression.expression, argument };
}
