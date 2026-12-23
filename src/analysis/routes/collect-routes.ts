import type ts from "typescript";
import type { AppCall } from "../express/index.js";
import { type Problem, reportMultipleApps } from "../problems/index.js";
import { findDuplicateCalls } from "./find-duplicate-calls.js";
import { type FoundRoute, readRoute } from "./read-route.js";

export interface CollectedRoutes {
  routes: FoundRoute[];
  problems: Problem[];
}

/** Turns every call on the app into either a route or a problem. */
export function collectRoutes(
  { appCalls, appCount }: { appCalls: readonly AppCall[]; appCount: number },
  checker: ts.TypeChecker,
): CollectedRoutes {
  const duplicateCalls = findDuplicateCalls(appCalls);
  const routes: FoundRoute[] = [];
  const problems: Problem[] = [];
  for (const appCall of appCalls) {
    const route = readRoute(appCall, duplicateCalls, checker);
    if (route.ok) routes.push(route.value);
    else problems.push(route.problem);
  }
  return appCount > 1 ? rejectRoutes(routes, problems) : { routes, problems };
}

/** One app may be mounted on another, or run as a separate server. Neither is converted. */
function rejectRoutes(
  routes: readonly FoundRoute[],
  problems: readonly Problem[],
): CollectedRoutes {
  const rejected = routes.map(({ call }) => reportMultipleApps(call));
  return { routes: [], problems: [...problems, ...rejected] };
}
