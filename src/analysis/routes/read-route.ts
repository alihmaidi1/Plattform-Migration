import type ts from "typescript";
import { findParameterNames, type FunctionCall, type RouteModel } from "../../models/index.js";
import type { AppCall } from "../express/index.js";
import {
  failure,
  reportAppCall,
  reportIndirectRegistration,
  reportMissingPathValue,
  reportDuplicateRoute,
  reportHandlerCount,
  type Result,
  success,
} from "../problems/index.js";
import {
  type FoundFunction,
  type FunctionNode,
  type FunctionReader,
  readHandler,
  readMiddleware,
  findMissingPathValue,
} from "../handlers/index.js";
import { findDirectStatement } from "./find-direct-statement.js";
import { findHttpMethod } from "./find-http-method.js";
import { readPath } from "./read-path.js";

export interface FoundRoute {
  route: Pick<RouteModel, "method" | "path" | "steps">;
  /** The functions between the path and the handler, which run before its steps. */
  middleware: FunctionCall[];
  call: ts.CallExpression;
  statement: ts.Statement;
  node: FunctionNode;
  /** The same function, when it is not written in the route itself. */
  handler: FoundFunction | undefined;
}

export function readRoute(
  appCall: AppCall,
  duplicateCalls: ReadonlySet<AppCall>,
  reader: FunctionReader,
): Result<FoundRoute> {
  const { call } = appCall;
  const method = findHttpMethod(appCall.method);
  if (!method) return failure(reportAppCall(call, appCall.method));
  const statement = findDirectStatement(appCall);
  if (!statement) return failure(reportIndirectRegistration(call));

  const [pathNode, ...functions] = call.arguments;
  const handlerNode = functions.pop();
  if (!pathNode || !handlerNode) return failure(reportHandlerCount(call));

  const path = readPath(pathNode);
  if (!path.ok) return path;
  if (duplicateCalls.has(appCall)) return failure(reportDuplicateRoute(call, method));

  const pathParameters = findParameterNames(path.value);
  const middleware = readFunctionsBefore(functions, pathParameters, reader);
  if (!middleware.ok) return middleware;
  const handler = readHandler(handlerNode, pathParameters, reader);
  if (!handler.ok) return handler;
  return success({
    route: { method, path: path.value, steps: handler.value.steps },
    middleware: middleware.value,
    call,
    statement,
    node: handler.value.node,
    handler: handler.value.found,
  });
}

/** Reads the `check` in `app.get("/a", check, handler)`. */
function readFunctionsBefore(
  functions: readonly ts.Expression[],
  pathParameters: readonly string[],
  reader: FunctionReader,
): Result<FunctionCall[]> {
  const calls: FunctionCall[] = [];
  for (const node of functions) {
    const middleware = readMiddleware(node, reader);
    if (!middleware.ok) return middleware;
    const missing = findMissingPathValue(middleware.value, pathParameters);
    if (missing !== undefined) return failure(reportMissingPathValue(node, missing));
    calls.push({ kind: "call", function: middleware.value, arguments: [] });
  }
  return success(calls);
}
