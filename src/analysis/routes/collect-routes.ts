import type ts from "typescript";
import type { AppCall } from "../express/index.js";
import {
  type Problem,
  reportMultipleApps,
  reportRouteOnUnsupportedVersion,
} from "../problems/index.js";
import { findDuplicateCalls } from "./find-duplicate-calls.js";
import { type FoundRoute, readRoute } from "./read-route.js";

export interface CollectedRoutes {
  routes: FoundRoute[];
  problems: Problem[];
}

interface ScannedApp {
  appCalls: readonly AppCall[];
  appCount: number;
  unsupportedVersion: ts.Node | undefined;
}

/** Turns every call on the app into either a route or a problem. */
export function collectRoutes(
  { appCalls, appCount, unsupportedVersion }: ScannedApp,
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
  if (unsupportedVersion)
    return rejectRoutes({ routes, problems }, reportRouteOnUnsupportedVersion);
  // One app may be mounted on another, or run as a separate server. Neither is converted.
  return appCount > 1
    ? rejectRoutes({ routes, problems }, reportMultipleApps)
    : { routes, problems };
}

/** Reports every route for a reason that lies in the project as a whole. */
function rejectRoutes(
  { routes, problems }: CollectedRoutes,
  report: (route: ts.Node) => Problem,
): CollectedRoutes {
  const rejected = routes.map(({ call }) => report(call));
  return { routes: [], problems: [...problems, ...rejected] };
}
