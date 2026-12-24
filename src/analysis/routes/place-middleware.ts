import type ts from "typescript";
import {
  buildAskSteps,
  isInFolder,
  type MiddlewareModel,
  type RouteModel,
} from "../../models/index.js";
import type { FoundMiddleware } from "./read-app-use.js";
import type { FoundRoute } from "./read-route.js";
import { standsBefore, standsBelowRoute } from "./reject-middleware.js";

export interface PlacedMiddleware extends FoundMiddleware {
  runs: MiddlewareModel["runs"];
}

/** Says when each middleware of the app runs in the new project. */
export function placeMiddleware(
  middleware: readonly FoundMiddleware[],
  routes: readonly FoundRoute[],
  bodyParser: ts.CallExpression | undefined,
): PlacedMiddleware[] {
  return middleware.map((found) => {
    if (standsBelowRoute(found, routes)) return { ...found, runs: "without-route" };
    const isBeforeBody = bodyParser !== undefined && standsBefore(found.call, bodyParser);
    return { ...found, runs: isBeforeBody ? "before-body" : "before-routes" };
  });
}

/**
 * The steps of a route, after those that ask its own middleware. A middleware of the app that
 * stands between routes becomes a part of each route below it.
 */
export function buildRouteSteps(
  { route, middleware, call }: FoundRoute,
  placed: readonly PlacedMiddleware[],
): RouteModel["steps"] {
  const above = placed.filter(
    (found) =>
      found.runs === "without-route" &&
      standsBefore(found.call, call) &&
      isInFolder(route.path, found.path),
  );
  const calls = [...above.flatMap((found) => found.calls), ...middleware];
  return [...buildAskSteps(calls), ...route.steps];
}
