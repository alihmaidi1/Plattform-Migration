import {
  buildAskSteps,
  type Diagnostic,
  isInFolder,
  mayBeInFolder,
  type MiddlewareModel,
  type RouteModel,
} from "../../models/index.js";
import { findAnswerProblem } from "./find-target-problem.js";
import { reportBehindLostMiddleware } from "./target-problems.js";

/**
 * Keeps the middleware whose answers ASP.NET Core sends in the same way, and the routes that need
 * no other. Middleware below a route is a part of the later routes, which are checked themselves.
 */
export function collectRepeatableMiddleware(
  allMiddleware: readonly MiddlewareModel[],
  allRoutes: readonly RouteModel[],
): { middleware: MiddlewareModel[]; routes: RouteModel[]; diagnostics: Diagnostic[] } {
  const middleware: MiddlewareModel[] = [];
  const lost: MiddlewareModel[] = [];
  const routes: RouteModel[] = [];
  const diagnostics: Diagnostic[] = [];
  for (const one of allMiddleware) {
    const cause = lost.find(({ path }) => isInFolder(one.path, path));
    const problem = cause
      ? reportBehindLostMiddleware(one, cause)
      : findAnswerProblem({ steps: buildAskSteps(one.calls), source: one.source });
    if (problem) {
      diagnostics.push(problem);
      lost.push(one);
    } else middleware.push(one);
  }
  for (const route of allRoutes) {
    const cause = lost.find(
      ({ path, runs }) => runs !== "without-route" && mayBeInFolder(route.path, path),
    );
    if (cause) diagnostics.push(reportBehindLostMiddleware(route, cause));
    else routes.push(route);
  }
  return { middleware, routes, diagnostics };
}
