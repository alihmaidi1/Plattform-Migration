import ts from "typescript";
import { findKinds, type Step } from "../../models/index.js";
import { failure, reportMissingBody, type Result, success } from "../problems/index.js";
import type { FunctionScope } from "./function-scope.js";
import { reportCode } from "./report-code.js";
import { readStatus } from "./read-status.js";
import { readValue } from "./read-value.js";

interface ResponseCall {
  /** Missing when the handler does not set a status. */
  status: ts.Expression | undefined;
  body: ts.Expression;
}

/** Reads `res.json(body)` or `res.status(status).json(body)`. */
export function readResponse(expression: ts.Expression, scope: FunctionScope): Result<Step> {
  const call = findResponseCall(expression, scope);
  if (!call) return failure(reportCode(expression, scope));

  const status = readStatus(call.status, scope);
  if (!status.ok) return status;
  const body = readValue(call.body, scope);
  if (!body.ok) return body;
  // Express sends no JSON at all for a missing value.
  if (findKinds(body.value).includes("missing")) {
    return failure(reportMissingBody(call.body));
  }
  return success({ kind: "respond", status: status.value, body: body.value });
}

function findResponseCall(
  expression: ts.Expression,
  { response, project }: FunctionScope,
): ResponseCall | undefined {
  const json = findMethodCall(expression, "json");
  if (!json || !response) return;
  const isResponse = (node: ts.Expression) =>
    ts.isIdentifier(node) && project.checker.getSymbolAtLocation(node) === response;
  if (isResponse(json.target)) return { status: undefined, body: json.argument };
  const status = findMethodCall(json.target, "status");
  return status && isResponse(status.target)
    ? { status: status.argument, body: json.argument }
    : undefined;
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
