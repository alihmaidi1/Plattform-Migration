import type ts from "typescript";
import { readsBody, isInFolder, mayBeInFolder } from "../../models/index.js";
import { type Problem, reportBodyAboveParser, reportPartialMiddleware } from "../problems/index.js";
import { standsBefore, standsBelowRoute } from "./middleware-order.js";
import type { FoundMiddleware } from "./read-app-use.js";
import type { FoundRoute } from "./read-route.js";

interface FoundInOrder {
  routes: FoundRoute[];
  middleware: FoundMiddleware[];
  problems: Problem[];
}

/** Reports the middleware that the new project cannot run at the same place among the routes. */
export function rejectMiddleware<T extends FoundInOrder>(
  found: T,
  bodyParser: ts.CallExpression | undefined,
): T {
  const kept: FoundMiddleware[] = [];
  const problems: Problem[] = [];
  for (const middleware of found.middleware) {
    const problem = findOrderProblem(middleware, found.routes, bodyParser);
    if (problem) problems.push(problem);
    else kept.push(middleware);
  }
  return { ...found, middleware: kept, problems: [...found.problems, ...problems] };
}

function findOrderProblem(
  middleware: FoundMiddleware,
  routes: readonly FoundRoute[],
  bodyParser: ts.CallExpression | undefined,
): Problem | undefined {
  const { call } = middleware;
  if (
    bodyParser &&
    standsBefore(call, bodyParser) &&
    middleware.calls.some((called) => readsBody(called.function.steps))
  ) {
    return reportBodyAboveParser(call);
  }
  if (!standsBelowRoute(middleware, routes)) return;
  const partial = routes.find(
    (route) => standsBefore(call, route.call) && coversPart(middleware.path, route.route.path),
  );
  return partial && reportPartialMiddleware(call, partial.route.path);
}

/** `/students/top` covers some requests of `/students/{id}`. */
function coversPart(folder: string, path: string): boolean {
  return mayBeInFolder(path, folder) && !isInFolder(path, folder);
}
