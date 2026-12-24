import type ts from "typescript";
import { findValues, isInFolder, mayBeInFolder } from "../../models/index.js";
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
export function rejectMiddleware(
  found: FoundInOrder,
  bodyParser: ts.CallExpression | undefined,
): FoundInOrder {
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
  if (bodyParser && standsBefore(call, bodyParser) && readsBody(middleware)) {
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

function readsBody({ calls }: FoundMiddleware): boolean {
  return calls
    .flatMap((called) => findValues(called.function.steps))
    .some((value) => value.kind === "input" && value.from === "body");
}
