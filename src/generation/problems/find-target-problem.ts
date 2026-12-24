import type { Diagnostic, RouteModel } from "../../models/index.js";
import { findTexts, measureDepth } from "../behavior/index.js";
import { reportBrokenText, reportDeepNesting, reportTildePath } from "./target-problems.js";

const DEEPEST_LEVEL = 31;

/** Finds why ASP.NET Core would not give the same answer for a route. */
export function findTargetProblem(route: RouteModel): Diagnostic | undefined {
  if (route.path.startsWith("/~")) return reportTildePath(route);
  return findAnswerProblem(route);
}

/** Finds text or nesting in the answers that ASP.NET Core would not send in the same way. */
export function findAnswerProblem(
  route: Pick<RouteModel, "steps" | "source">,
): Diagnostic | undefined {
  if (measureDepth(route.steps) > DEEPEST_LEVEL) return reportDeepNesting(route, DEEPEST_LEVEL);
  if (findTexts(route.steps).some((text) => !text.isWellFormed())) return reportBrokenText(route);
  return;
}
