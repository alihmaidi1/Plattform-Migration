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

type ReportRoute = (route: ts.Node) => Problem;

/** Turns every call on the app into either a route or a problem. */
export function collectRoutes(app: ScannedApp, checker: ts.TypeChecker): CollectedRoutes {
  const found = readRoutes(app.appCalls, checker);
  const report = findProjectReport(app);
  return report ? rejectRoutes(found, report) : found;
}

function readRoutes(appCalls: readonly AppCall[], checker: ts.TypeChecker): CollectedRoutes {
  const duplicateCalls = findDuplicateCalls(appCalls);
  const routes: FoundRoute[] = [];
  const problems: Problem[] = [];
  for (const appCall of appCalls) {
    const route = readRoute(appCall, duplicateCalls, checker);
    if (route.ok) routes.push(route.value);
    else problems.push(route.problem);
  }
  return { routes, problems };
}

/** The message for every route, when the project as a whole cannot be converted. */
function findProjectReport({ unsupportedVersion, appCount }: ScannedApp): ReportRoute | undefined {
  if (unsupportedVersion) return reportRouteOnUnsupportedVersion;
  // One app may be mounted on another, or run as a separate server. Neither is converted.
  return appCount > 1 ? reportMultipleApps : undefined;
}

function rejectRoutes({ routes, problems }: CollectedRoutes, report: ReportRoute): CollectedRoutes {
  return { routes: [], problems: [...problems, ...routes.map(({ call }) => report(call))] };
}
