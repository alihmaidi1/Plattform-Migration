import ts from "typescript";
import type { RouteModel } from "../../models/index.js";
import type { AppCall } from "../express/index.js";
import {
  failure,
  type Problem,
  reportAppCall,
  reportHttpMethod,
  reportIndirectRegistration,
  reportMiddleware,
  reportDuplicateRoute,
  reportSeveralHandlers,
  type Result,
  success,
} from "../problems/index.js";
import { readHandler } from "./read-handler.js";
import { readPath } from "./read-path.js";

const OTHER_HTTP_METHODS = new Set(["delete", "patch", "post", "put"]);

export interface FoundRoute {
  route: Pick<RouteModel, "method" | "path" | "response">;
  call: ts.CallExpression;
  statement: ts.Statement;
}

export function readRoute(
  appCall: AppCall,
  duplicateCalls: ReadonlySet<AppCall>,
  checker: ts.TypeChecker,
): Result<FoundRoute> {
  const { method, call } = appCall;
  if (method !== "get") return failure(reportOtherCall(appCall));
  const statement = findDirectStatement(appCall);
  if (!statement) return failure(reportIndirectRegistration(call));

  const [pathNode, handlerNode, extra] = call.arguments;
  if (!pathNode || !handlerNode || extra) return failure(reportSeveralHandlers(call));

  const path = readPath(pathNode);
  if (!path.ok) return path;
  if (duplicateCalls.has(appCall)) return failure(reportDuplicateRoute(call));

  const response = readHandler(handlerNode, checker);
  if (!response.ok) return response;
  return success({
    route: { method: "GET", path: path.value, response: response.value },
    call,
    statement,
  });
}

function reportOtherCall({ method, call }: AppCall): Problem {
  if (OTHER_HTTP_METHODS.has(method)) return reportHttpMethod(call, method);
  return method === "use" ? reportMiddleware(call) : reportAppCall(call, method);
}

/** The statement of a route at the top level. In a function or condition it may never run. */
function findDirectStatement({ call, app }: AppCall): ts.Statement | undefined {
  let current: ts.Node = call;
  while (ts.isPropertyAccessExpression(current.parent) || ts.isCallExpression(current.parent)) {
    current = current.parent;
  }
  const statement = current.parent;
  const isDirect = ts.isExpressionStatement(statement) && statement.parent === app.getSourceFile();
  return isDirect ? statement : undefined;
}
