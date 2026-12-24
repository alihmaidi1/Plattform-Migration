import ts from "typescript";
import { findParameterNames, type RouteModel } from "../../models/index.js";
import { type AppCall, findEndOfChain } from "../express/index.js";
import {
  failure,
  type Problem,
  reportAppCall,
  reportIndirectRegistration,
  reportMiddleware,
  reportDuplicateRoute,
  reportHandlerCount,
  type Result,
  success,
} from "../problems/index.js";
import { readHandler } from "../handlers/index.js";
import { findHttpMethod } from "./find-http-method.js";
import { readPath } from "./read-path.js";

export interface FoundRoute {
  route: Pick<RouteModel, "method" | "path" | "steps">;
  call: ts.CallExpression;
  statement: ts.Statement;
}

export function readRoute(
  appCall: AppCall,
  duplicateCalls: ReadonlySet<AppCall>,
  checker: ts.TypeChecker,
): Result<FoundRoute> {
  const { call } = appCall;
  const method = findHttpMethod(appCall.method);
  if (!method) return failure(reportOtherCall(appCall));
  const statement = findDirectStatement(appCall);
  if (!statement) return failure(reportIndirectRegistration(call));

  const [pathNode, handlerNode, extra] = call.arguments;
  if (!pathNode || !handlerNode || extra) return failure(reportHandlerCount(call));

  const path = readPath(pathNode);
  if (!path.ok) return path;
  if (duplicateCalls.has(appCall)) return failure(reportDuplicateRoute(call, method));

  const steps = readHandler(handlerNode, findParameterNames(path.value), checker);
  if (!steps.ok) return steps;
  return success({
    route: { method, path: path.value, steps: steps.value },
    call,
    statement,
  });
}

function reportOtherCall({ method, call }: AppCall): Problem {
  return method === "use" ? reportMiddleware(call) : reportAppCall(call, method);
}

/** The statement of a route at the top level. In a function or condition it may never run. */
function findDirectStatement({ call, app }: AppCall): ts.Statement | undefined {
  const statement = findEndOfChain(call).parent;
  const isDirect = ts.isExpressionStatement(statement) && statement.parent === app.getSourceFile();
  return isDirect ? statement : undefined;
}
