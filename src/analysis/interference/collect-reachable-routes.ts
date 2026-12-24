import type ts from "typescript";
import { isCoveredBy, sharesRequests } from "../../models/index.js";
import type { ExpressUsage } from "../express/index.js";
import { findLoadedFiles } from "../imports/index.js";
import { type Problem, reportAffectedRoute, reportDuplicateRoute } from "../problems/index.js";
import type { SourceProject } from "../project/index.js";
import type { AppRoutes, CollectedRoutes, FoundRoute } from "../routes/index.js";
import { findInterferences, type Interference } from "./find-interferences.js";

/** Keeps the routes that answer in Express as they stand in the code, and reports the others. */
export function collectReachableRoutes(
  {
    routes: found,
    middleware,
    bodyParsers,
  }: Pick<AppRoutes, "routes" | "middleware" | "bodyParsers">,
  { usages, unreadCode }: { usages: readonly ExpressUsage[]; unreadCode: readonly Problem[] },
  project: SourceProject,
): CollectedRoutes {
  const [first] = found;
  if (!first) return { routes: [], problems: [] };
  // Every route is in the file of the only app.
  const loadedFiles = findLoadedFiles(first.call.getSourceFile(), project);
  const readCalls = new Set([...[...found, ...middleware].map(({ call }) => call), ...bodyParsers]);
  const interferences = findInterferences(usages, readCalls, unreadCode);
  const routes: FoundRoute[] = [];
  const affected: FoundRoute[] = [];
  const problems: Problem[] = [];
  for (const route of found) {
    const cause =
      findCause(route, interferences, loadedFiles) ?? findAffectedCause(route, affected);
    const problem = cause
      ? reportAffectedRoute(route.call, cause)
      : findHidingProblem(route, routes);
    if (cause) affected.push(route);
    if (problem) problems.push(problem);
    else routes.push(route);
  }
  return { routes, problems };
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

function findCause(
  { route, call }: FoundRoute,
  interferences: readonly Interference[],
  loadedFiles: ReadonlySet<ts.SourceFile>,
): Interference | undefined {
  return interferences.find(
    (interference) =>
      interference.mayAffect(route) && mayRunBefore(interference, call, loadedFiles),
  );
}

function mayRunBefore(
  { file, position, timing }: Interference,
  route: ts.CallExpression,
  loadedFiles: ReadonlySet<ts.SourceFile>,
): boolean {
  if (timing === "around-app") return true;
  // A file that the app's file does not load can only run after it, such as server.ts or a test.
  if (file !== route.getSourceFile()) return loadedFiles.has(file);
  return timing === "any-time" || position < route.getStart();
}
