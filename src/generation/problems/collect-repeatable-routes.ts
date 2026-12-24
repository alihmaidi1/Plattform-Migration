import type { Diagnostic, RouteModel } from "../../models/index.js";
import { findOrderProblem } from "./find-order-problem.js";
import { findTargetProblem } from "./find-target-problem.js";

/** Keeps the routes that ASP.NET Core can answer in the same way, and reports the others. */
export function collectRepeatableRoutes(allRoutes: readonly RouteModel[]): {
  routes: RouteModel[];
  diagnostics: Diagnostic[];
} {
  const routes: RouteModel[] = [];
  const lostRoutes: RouteModel[] = [];
  const diagnostics: Diagnostic[] = [];
  for (const route of allRoutes) {
    const problem = findTargetProblem(route) ?? findOrderProblem(route, { routes, lostRoutes });
    if (problem) {
      diagnostics.push(problem);
      lostRoutes.push(route);
    } else routes.push(route);
  }
  return { routes, diagnostics };
}
