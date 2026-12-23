import type { Diagnostic, JsonValue, RouteModel } from "../../models/index.js";
import { reportBrokenText, reportDeepNesting, reportTildePath } from "./target-problems.js";

const DEEPEST_LEVEL = 31;

/** Finds why ASP.NET Core would not give the same answer for a route. */
export function findTargetProblem(route: RouteModel): Diagnostic | undefined {
  const { body } = route.response;
  if (route.path.startsWith("/~")) return reportTildePath(route);
  if (measureDepth(body) > DEEPEST_LEVEL) return reportDeepNesting(route, DEEPEST_LEVEL);
  if (hasBrokenText(body)) return reportBrokenText(route);
  return;
}

function measureDepth(value: JsonValue): number {
  if (value === null || typeof value !== "object") return 0;
  return 1 + Math.max(0, ...Object.values(value).map(measureDepth));
}

function hasBrokenText(value: JsonValue): boolean {
  if (typeof value === "string") return !value.isWellFormed();
  if (value === null || typeof value !== "object") return false;
  return Object.entries(value).some(([key, item]) => !key.isWellFormed() || hasBrokenText(item));
}
