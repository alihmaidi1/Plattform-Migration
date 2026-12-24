import type ts from "typescript";
import { findWideParameters, type FunctionReader, type WideParameters } from "../handlers/index.js";
import type { AppCall } from "../express/index.js";
import {
  type Problem,
  reportMultipleApps,
  reportRouteOnUnsupportedVersion,
} from "../problems/index.js";
import type { SourceProject } from "../project/index.js";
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
export function collectRoutes(app: ScannedApp, project: SourceProject): CollectedRoutes {
  const found = readRoutes(app.appCalls, project, new Set());
  const report = findProjectReport(app);
  return report ? rejectRoutes(found, report) : found;
}

function readRoutes(
  appCalls: readonly AppCall[],
  project: SourceProject,
  wideParameters: WideParameters,
): CollectedRoutes {
  const reader: FunctionReader = { project, wideParameters, known: new Map() };
  const duplicateCalls = findDuplicateCalls(appCalls);
  const routes: FoundRoute[] = [];
  const problems: Problem[] = [];
  for (const appCall of appCalls) {
    const route = readRoute(appCall, duplicateCalls, reader);
    if (route.ok) routes.push(route.value);
    else problems.push(route.problem);
  }
  // A function is written once for all its callers, and a later one can give it other values. So
  // the routes are read again until every parameter allows for everything that it gets.
  const wide = routes.flatMap(({ route }) => findWideParameters(route.steps));
  return wide.every((parameter) => wideParameters.has(parameter))
    ? { routes, problems }
    : readRoutes(appCalls, project, new Set([...wideParameters, ...wide]));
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
