import ts from "typescript";
import type { RouteModel } from "../models/route.js";
import type { AppCall } from "./express-usage.js";
import { type Problem, type Result, unsupported } from "./problem.js";
import { readRouteHandler } from "./route-handler.js";
import { readRoutePath, routePathKey } from "./route-path.js";

const OTHER_HTTP_METHODS = new Set(["delete", "patch", "post", "put"]);

export interface FoundRoute {
  route: Omit<RouteModel, "source">;
  node: ts.Node;
}

/** Turns every call on the app into either a route or a problem. */
export function readRoutes(
  appCalls: readonly AppCall[],
  checker: ts.TypeChecker,
): { routes: FoundRoute[]; problems: Problem[] } {
  const routes: FoundRoute[] = [];
  const problems: Problem[] = [];
  const seenPaths = new Set<string>();
  for (const appCall of appCalls) {
    const result =
      appCall.method === "get"
        ? readGetRoute(appCall, seenPaths, checker)
        : reportOtherCall(appCall);
    if (result.ok) routes.push({ route: result.value, node: appCall.call });
    else problems.push(result.problem);

    const path = readLiteralPath(appCall);
    if (path !== undefined) seenPaths.add(routePathKey(path));
  }
  return { routes, problems };
}

function readLiteralPath({ method, call }: AppCall): string | undefined {
  const [pathNode] = call.arguments;
  if (method !== "get" || !pathNode) return;
  const path = readRoutePath(pathNode);
  return path.ok ? path.value : undefined;
}

function readGetRoute(
  { call, app }: AppCall,
  seenPaths: ReadonlySet<string>,
  checker: ts.TypeChecker,
): Result<FoundRoute["route"]> {
  if (!isRegisteredDirectly(call, app)) {
    return unsupported(
      "unsupported-route-registration",
      "The route is not registered at the top level of the file that creates the app.",
      call,
    );
  }
  const [pathNode, handler, extra] = call.arguments;
  if (!pathNode || !handler || extra) {
    return unsupported(
      "unsupported-route-handler",
      "The route has more than one handler or middleware.",
      call,
    );
  }
  const path = readRoutePath(pathNode);
  if (!path.ok) return path;
  if (seenPaths.has(routePathKey(path.value))) {
    return unsupported(
      "duplicate-route",
      "An earlier GET route matches the same path, so this one may never answer.",
      call,
    );
  }
  const response = readRouteHandler(handler, checker);
  if (!response.ok) return response;
  return { ok: true, value: { method: "GET", path: path.value, response: response.value } };
}

/** A route inside a function or condition may never be registered. */
function isRegisteredDirectly(call: ts.CallExpression, app: ts.VariableDeclaration): boolean {
  let current: ts.Node = call;
  while (ts.isPropertyAccessExpression(current.parent) || ts.isCallExpression(current.parent)) {
    current = current.parent;
  }
  return ts.isExpressionStatement(current.parent) && current.parent.parent === app.getSourceFile();
}

function reportOtherCall({ method, call }: AppCall): { ok: false; problem: Problem } {
  if (OTHER_HTTP_METHODS.has(method)) {
    return unsupported(
      "unsupported-http-method",
      `app.${method}() is not supported. Only GET routes are converted.`,
      call,
    );
  }
  if (method === "use") {
    return unsupported(
      "unsupported-middleware",
      "app.use() is not supported. It can change the response of every route.",
      call,
    );
  }
  return unsupported("unsupported-app-call", `app.${method}() is not supported.`, call);
}
