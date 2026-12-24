import type ts from "typescript";
import {
  type Diagnostic,
  type MiddlewareModel,
  type ProjectPart,
  type RequestBody,
  type RouteModel,
  sortBySource,
} from "../models/index.js";
import { findLostComments, findCommentsAbove } from "./comments/index.js";
import type { Problem } from "./problems/index.js";
import { locate } from "./project/index.js";
import { buildRouteSteps, type FoundRoute, type PlacedMiddleware } from "./routes/index.js";

export interface ProjectAnalysis {
  routes: RouteModel[];
  diagnostics: Diagnostic[];
  /** Missing when the app has none that is converted. */
  middleware?: MiddlewareModel[];
  /** Missing when the project does not read JSON bodies. */
  requestBody?: RequestBody;
  /** Every part of the project. Missing when nothing uses an app. */
  parts?: ProjectPart[];
}

/** Replaces compiler nodes with file and line, so that the result is plain data. */
export function buildReport(
  {
    routes,
    middleware,
  }: {
    routes: readonly FoundRoute[];
    middleware: readonly PlacedMiddleware[];
  },
  problems: readonly Problem[],
  root: string,
): ProjectAnalysis {
  return {
    routes: routes.map((route) => ({
      ...buildRoute(route, root),
      steps: buildRouteSteps(route, middleware),
    })),
    ...(middleware.length > 0 && {
      middleware: middleware.map((found) => buildMiddleware(found, root)),
    }),
    diagnostics: sortBySource(problems.map((problem) => buildDiagnostic(problem, root))),
  };
}

function buildDiagnostic(problem: Problem, root: string): Diagnostic {
  const { code, message, file, position, cause } = problem;
  const diagnostic = { code, message, source: locate(file, position, root) };
  return cause ? { ...diagnostic, cause: locate(cause.file, cause.position, root) } : diagnostic;
}

function buildRoute({ route, call, statement, handler }: FoundRoute, root: string): RouteModel {
  const found = {
    ...route,
    source: locate(call.getSourceFile(), call.getStart(), root),
    comments: findCommentsAbove(statement),
    lostComments: locateLostComments(call, statement, root),
  };
  if (!handler) return found;
  return {
    ...found,
    handler: locate(handler.node.getSourceFile(), handler.node.getStart(), root),
    comments: [...found.comments, ...handler.statements.flatMap(findCommentsAbove)],
    lostComments: [
      ...found.lostComments,
      ...handler.statements.flatMap((part) => locateLostComments(part, part, root)),
    ],
  };
}

function buildMiddleware(
  { path, calls, runs, call, statement }: PlacedMiddleware,
  root: string,
): MiddlewareModel {
  return {
    path,
    calls,
    runs,
    source: locate(call.getSourceFile(), call.getStart(), root),
    comments: findCommentsAbove(statement),
    lostComments: locateLostComments(call, statement, root),
  };
}

function locateLostComments(
  code: ts.Node,
  statement: ts.Statement,
  root: string,
): RouteModel["lostComments"] {
  const file = statement.getSourceFile();
  return findLostComments(code, statement).map((position) => locate(file, position, root));
}
