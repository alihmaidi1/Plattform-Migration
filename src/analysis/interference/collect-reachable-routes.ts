import type ts from "typescript";
import { isCoveredBy, sharesRequests } from "../../models/index.js";
import type { ExpressUsage } from "../express/index.js";
import { findLoadedFiles } from "../imports/index.js";
import { type Problem, reportAffectedRoute, reportDuplicateRoute } from "../problems/index.js";
import type { SourceProject } from "../project/index.js";
import type { AppRoutes, CollectedRoutes, FoundMiddleware, FoundRoute } from "../routes/index.js";
import { collectReachableMiddleware } from "./collect-reachable-middleware.js";
import { findCause } from "./find-cause.js";
import { findInterferences } from "./find-interferences.js";

/** Keeps the routes and middleware that Express runs as they stand in the code, and reports the others. */
export function collectReachableRoutes(
  {
    routes: found,
    middleware,
    bodyParsers,
  }: Pick<AppRoutes, "routes" | "middleware" | "bodyParsers">,
  { usages, unreadCode }: { usages: readonly ExpressUsage[]; unreadCode: readonly Problem[] },
  project: SourceProject,
): CollectedRoutes & { middleware: FoundMiddleware[] } {
  const [first] = found;
  if (!first) return { routes: [], middleware, problems: [] };
  // Every route is in the file of the only app.
  const loadedFiles = findLoadedFiles(first.call.getSourceFile(), project);
  const readCalls = new Set([...[...found, ...middleware].map(({ call }) => call), ...bodyParsers]);
  const reachable = collectReachableMiddleware(
    middleware,
    findInterferences(usages, readCalls, unreadCode),
    loadedFiles,
  );
  const { interferences } = reachable;
  const routes: FoundRoute[] = [];
  const affected: FoundRoute[] = [];
  const problems: Problem[] = [...reachable.problems];
  for (const route of found) {
    const cause =
      findCause({ call: route.call, requests: route.route }, interferences, loadedFiles) ??
      findAffectedCause(route, affected);
    const problem = cause
      ? reportAffectedRoute(route.call, cause)
      : findHidingProblem(route, routes);
    if (cause) affected.push(route);
    if (problem) problems.push(problem);
    else routes.push(route);
  }
  return { routes, middleware: reachable.middleware, problems };
}

/** An earlier route that is not converted would answer some requests of this one. */
function findAffectedCause(
  { route }: FoundRoute,
  affected: readonly FoundRoute[],
): { file: ts.SourceFile; position: number } | undefined {
  const cause = affected.find(
    ({ route: earlier }) =>
      earlier.method === route.method && sharesRequests(earlier.path, route.path),
  );
  return cause && { file: cause.call.getSourceFile(), position: cause.call.getStart() };
}

/**
 * `/students/:id` answers every request for a later `/students/top`. `findDuplicateCalls` already
 * found equal paths, also those of earlier routes that are not supported.
 */
function findHidingProblem(
  { route, call }: FoundRoute,
  earlierRoutes: readonly FoundRoute[],
): Problem | undefined {
  const isHidden = earlierRoutes.some(
    ({ route: earlier }) =>
      earlier.method === route.method && isCoveredBy(route.path, earlier.path),
  );
  return isHidden ? reportDuplicateRoute(call, route.method) : undefined;
}
