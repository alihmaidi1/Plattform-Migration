import { compareSources, type Diagnostic, type RouteModel } from "../models/index.js";
import { findLostComments, findCommentsAbove } from "./comments/index.js";
import type { Problem } from "./problems/index.js";
import { locate } from "./project/index.js";
import type { FoundRoute } from "./routes/index.js";

export interface ProjectAnalysis {
  routes: RouteModel[];
  diagnostics: Diagnostic[];
}

/** Replaces compiler nodes with file and line, so that the result is plain data. */
export function buildReport(
  routes: readonly FoundRoute[],
  problems: readonly Problem[],
  root: string,
): ProjectAnalysis {
  return {
    routes: routes.map((route) => buildRoute(route, root)),
    diagnostics: problems
      .map(({ code, message, file, position }) => ({
        code,
        message,
        source: locate(file, position, root),
      }))
      .sort((a, b) => compareSources(a.source, b.source)),
  };
}

function buildRoute({ route, call, statement }: FoundRoute, root: string): RouteModel {
  const file = call.getSourceFile();
  return {
    ...route,
    source: locate(file, call.getStart(), root),
    comments: findCommentsAbove(statement),
    lostComments: findLostComments(call, statement).map((position) => locate(file, position, root)),
  };
}
