import ts from "typescript";
import type { Step } from "../../models/index.js";
import {
  failure,
  reportHandlerNotInline,
  reportHandlerParameters,
  reportHandlerWithoutAnswer,
  type Result,
  success,
} from "../problems/index.js";
import type { HandlerScope } from "./handler-scope.js";
import { type Flow, readExpressionBody, readStatements } from "./read-statements.js";

/** Reads what a handler does, from the request to its JSON response. */
export function readHandler(
  handler: ts.Expression,
  pathParameters: readonly string[],
  checker: ts.TypeChecker,
): Result<Step[]> {
  if (!ts.isArrowFunction(handler) && !ts.isFunctionExpression(handler)) {
    return failure(reportHandlerNotInline(handler));
  }
  const names = findRequestAndResponse(handler, checker);
  if (!names) return failure(reportHandlerParameters(handler));

  const flow = readBody({ handler, ...names, pathParameters, checker });
  if (!flow.ok) return flow;
  return flow.value.ending === "open"
    ? failure(reportHandlerWithoutAnswer(handler))
    : success(flow.value.steps);
}

function readBody(scope: HandlerScope): Result<Flow> {
  const { body } = scope.handler;
  return ts.isBlock(body)
    ? readStatements(body.statements, scope)
    : readExpressionBody(body, scope);
}

/** The first two parameters, when Express calls the function as a plain handler. */
function findRequestAndResponse(
  { parameters, asteriskToken }: HandlerScope["handler"],
  checker: ts.TypeChecker,
): Pick<HandlerScope, "request" | "response"> | undefined {
  // Calling a generator does not run its body, and Express skips a handler with four parameters.
  if (asteriskToken || parameters.length > 3 || !parameters.every(isPlainParameter)) return;
  const [request, response] = parameters.map(({ name }) => checker.getSymbolAtLocation(name));
  return request && response && { request, response };
}

function isPlainParameter(parameter: ts.ParameterDeclaration): boolean {
  const { name, initializer, dotDotDotToken } = parameter;
  return ts.isIdentifier(name) && !initializer && !dotDotDotToken;
}
