import type { Diagnostic, RouteModel } from "../../models/index.js";
import { findTargetProblem } from "./find-target-problem.js";

/** Keeps the routes that ASP.NET Core can answer in the same way, and reports the others. */
export function collectRepeatableRoutes(allRoutes: readonly RouteModel[]): {
  routes: RouteModel[];
  diagnostics: Diagnostic[];
} {
  const routes: RouteModel[] = [];
  const diagnostics: Diagnostic[] = [];
  for (const route of allRoutes) {
    const problem = findTargetProblem(route);
    if (problem) diagnostics.push(problem);
    else routes.push(route);
  }
  return { routes, diagnostics };
}
