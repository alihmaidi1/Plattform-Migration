import type ts from "typescript";
import type { ExpressUsage } from "../express/index.js";
import { findLoadedFiles } from "../imports/index.js";
import { type Problem, reportAffectedRoute } from "../problems/index.js";
import type { SourceProject } from "../project/index.js";
import type { CollectedRoutes, FoundRoute } from "../routes/index.js";
import { findInterferences, type Interference } from "./find-interferences.js";

/** Keeps the routes that no unsupported code can answer first or change. */
export function collectUnaffectedRoutes(
  found: readonly FoundRoute[],
  { usages, unreadCode }: { usages: readonly ExpressUsage[]; unreadCode: readonly Problem[] },
  project: SourceProject,
): CollectedRoutes {
  const [first] = found;
  if (!first) return { routes: [], problems: [] };
  // Every route is in the file of the only app.
  const loadedFiles = findLoadedFiles(first.call.getSourceFile(), project);
  const interferences = findInterferences(usages, unreadCode);
  const routes: FoundRoute[] = [];
  const problems: Problem[] = [];
  for (const route of found) {
    const cause = findCause(route, interferences, loadedFiles);
    if (cause) problems.push(reportAffectedRoute(route.call, cause));
    else routes.push(route);
  }
  return { routes, problems };
}

function findCause(
  { route, call }: FoundRoute,
  interferences: readonly Interference[],
  loadedFiles: ReadonlySet<ts.SourceFile>,
): Interference | undefined {
  return interferences.find(
    (interference) =>
      interference.mayAffect(route.path) && mayRunBefore(interference, call, loadedFiles),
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
