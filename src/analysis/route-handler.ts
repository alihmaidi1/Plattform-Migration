import ts from "typescript";
import type { RouteModel } from "../models/index.js";
import { evaluateLiteral } from "./json-literal.js";
import { type Result, unsupported } from "./problem.js";

type Response = RouteModel["response"];
type InlineFunction = ts.ArrowFunction | ts.FunctionExpression;

/** Reads a handler that only sends a static JSON response. */
export function readRouteHandler(
  handler: ts.Expression,
  checker: ts.TypeChecker,
): Result<Response> {
  if (!ts.isArrowFunction(handler) && !ts.isFunctionExpression(handler)) {
    return unsupported(
      "unsupported-route-handler",
      "The handler is not an inline function.",
      handler,
    );
  }
  const response = findResponseParameter(handler, checker);
  const sent = findOnlyExpression(handler.body);
  const call = response && sent && readResponseCall(sent, response, checker);
  if (!call) {
    return unsupported(
      "unsupported-route-handler",
      "The handler does more than send one JSON response with res.json() or res.status().json().",
      handler,
    );
  }
  const status = readStatus(call.status);
  if (!status.ok) return status;
  const body = evaluateLiteral(call.body);
  if (!body.ok) {
    return unsupported(
      "unsupported-response-body",
      "The response body is not a static JSON literal.",
      body.node,
    );
  }
  return { ok: true, value: { status: status.value, body: body.value } };
}

/** The symbol of the second parameter, when Express calls the function as a plain handler. */
function findResponseParameter(
  handler: InlineFunction,
  checker: ts.TypeChecker,
): ts.Symbol | undefined {
  const { parameters, asteriskToken } = handler;
  // Calling a generator does not run its body, and Express skips a handler with four parameters.
  if (asteriskToken || parameters.length > 3) return;
  const isPlain = parameters.every(
    ({ name, initializer, dotDotDotToken }) =>
      ts.isIdentifier(name) && !initializer && !dotDotDotToken,
  );
  const response = parameters[1];
  return isPlain && response ? checker.getSymbolAtLocation(response.name) : undefined;
}

function findOnlyExpression(body: ts.ConciseBody): ts.Expression | undefined {
  if (!ts.isBlock(body)) return body;
  const [statement, second] = body.statements;
  if (!statement || second) return;
  return ts.isExpressionStatement(statement) || ts.isReturnStatement(statement)
    ? statement.expression
    : undefined;
}

/** Splits `res.json(body)` or `res.status(status).json(body)` into its parts. */
function readResponseCall(
  node: ts.Expression,
  response: ts.Symbol,
  checker: ts.TypeChecker,
): { status: ts.Expression | undefined; body: ts.Expression } | undefined {
  const isResponse = (target: ts.Expression) =>
    ts.isIdentifier(target) && checker.getSymbolAtLocation(target) === response;
  const json = readMethodCall(node, "json");
  if (!json) return;
  if (isResponse(json.target)) return { status: undefined, body: json.argument };
  const status = readMethodCall(json.target, "status");
  if (!status || !isResponse(status.target)) return;
  return { status: status.argument, body: json.argument };
}

function readMethodCall(
  node: ts.Expression,
  method: string,
): { target: ts.Expression; argument: ts.Expression } | undefined {
  if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return;
  const [argument, second] = node.arguments;
  if (node.expression.name.text !== method || !argument || second) return;
  return { target: node.expression.expression, argument };
}

function readStatus(node: ts.Expression | undefined): Result<number> {
  if (!node) return { ok: true, value: 200 };
  const status = evaluateLiteral(node);
  if (!status.ok || typeof status.value !== "number" || !allowsBody(status.value)) {
    return unsupported(
      "unsupported-response-status",
      "The response status is not a literal from 200 to 599 that allows a body.",
      node,
    );
  }
  return { ok: true, value: status.value };
}

/** Express sends no body with 204, 205 and 304, whatever the handler passes to json(). */
function allowsBody(status: number): boolean {
  return (
    Number.isInteger(status) && status >= 200 && status <= 599 && ![204, 205, 304].includes(status)
  );
}
