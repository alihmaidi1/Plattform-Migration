import type ts from "typescript";
import type { RequestBody } from "../../models/index.js";
import { type FunctionReader, type GivenValues, measureGiven } from "../handlers/index.js";
import { type AppCall, isBodyParser, isExpress4 } from "../express/index.js";
import {
  type Problem,
  reportMultipleApps,
  reportRouteBeforeBody,
  reportRouteOnUnsupportedVersion,
} from "../problems/index.js";
import { type ListWrites, measureWrites } from "../lists/index.js";
import type { SourceProject } from "../project/index.js";
import { findDirectStatement } from "./find-direct-statement.js";
import { findDuplicateCalls } from "./find-duplicate-calls.js";
import { standsBefore } from "./middleware-order.js";
import { type FoundMiddleware, readAppUse } from "./read-app-use.js";
import { type FoundRoute, readRoute } from "./read-route.js";
import { rejectMiddleware } from "./reject-middleware.js";

export interface CollectedRoutes {
  routes: FoundRoute[];
  problems: Problem[];
}

interface FoundCalls extends CollectedRoutes {
  /** Every converted `app.use(...)` with functions of the project. */
  middleware: FoundMiddleware[];
}

export interface AppRoutes extends FoundCalls {
  /** The calls that make the project read JSON bodies. */
  bodyParsers: ts.CallExpression[];
  requestBody: RequestBody | undefined;
}

interface ScannedApp {
  appCalls: readonly AppCall[];
  appCount: number;
  unsupportedVersion: ts.Node | undefined;
}

type ReportRoute = (route: ts.Node) => Problem;

/** Turns every call on the app into a route, a reader of the body, a middleware or a problem. */
export function collectRoutes(app: ScannedApp, project: SourceProject): AppRoutes {
  const bodyParsers = findBodyParsers(app.appCalls, project);
  const otherCalls = app.appCalls.filter(({ call }) => !bodyParsers.includes(call));
  const [firstParser] = bodyParsers;
  const all = readRoutes(otherCalls, project, {
    hasBody: firstParser !== undefined,
    given: new Map(),
    writes: new Map(),
  });
  const found = rejectMiddleware(
    firstParser ? rejectEarlierRoutes(all, firstParser) : all,
    firstParser,
  );
  const report = findProjectReport(app);
  return {
    ...(report ? rejectAll(found, report) : found),
    bodyParsers,
    requestBody: firstParser && describeBody(project),
  };
}

function findBodyParsers(
  appCalls: readonly AppCall[],
  { checker }: SourceProject,
): ts.CallExpression[] {
  return appCalls
    .filter((appCall) => isBodyParser(appCall, checker) && findDirectStatement(appCall))
    .map(({ call }) => call);
}

function describeBody({ manifest }: SourceProject): RequestBody {
  return { withoutJson: manifest && isExpress4(manifest) ? "empty-object" : "missing" };
}

function readRoutes(
  appCalls: readonly AppCall[],
  project: SourceProject,
  shared: { hasBody: boolean; given: GivenValues; writes: ListWrites },
): FoundCalls {
  const size = measureShared(shared);
  const reader: FunctionReader = {
    project,
    ...shared,
    known: new Map(),
    knownMiddleware: new Map(),
    lists: new Map(),
  };
  const duplicateCalls = findDuplicateCalls(appCalls);
  const routes: FoundRoute[] = [];
  const middleware: FoundMiddleware[] = [];
  const problems: Problem[] = [];
  for (const appCall of appCalls) {
    if (appCall.method === "use") {
      const found = readAppUse(appCall, reader);
      if (found.ok) middleware.push(found.value);
      else problems.push(found.problem);
      continue;
    }
    const route = readRoute(appCall, duplicateCalls, reader);
    if (route.ok) routes.push(route.value);
    else problems.push(route.problem);
  }
  // A function is written once for all its callers, and a later one can give it other values. So
  // the routes are read again until every parameter and every field of a list allows for everything
  // that it gets.
  return measureShared(shared) === size
    ? { routes, middleware, problems }
    : readRoutes(appCalls, project, shared);
}

function measureShared({ given, writes }: Pick<FunctionReader, "given" | "writes">): number {
  return measureGiven(given) + measureWrites(writes);
}

/** The new project reads the body before every route, so all of them have to stand after it. */
function rejectEarlierRoutes(
  { routes, middleware, problems }: FoundCalls,
  parser: ts.CallExpression,
): FoundCalls {
  const isEarlier = ({ call }: FoundRoute) => standsBefore(call, parser);
  return {
    middleware,
    routes: routes.filter((route) => !isEarlier(route)),
    problems: [
      ...problems,
      ...routes.filter(isEarlier).map(({ call }) => reportRouteBeforeBody(call)),
    ],
  };
}

/** The message for every call, when the project as a whole cannot be converted. */
function findProjectReport({ unsupportedVersion, appCount }: ScannedApp): ReportRoute | undefined {
  if (unsupportedVersion) return reportRouteOnUnsupportedVersion;
  // One app may be mounted on another, or run as a separate server. Neither is converted.
  return appCount > 1 ? reportMultipleApps : undefined;
}

function rejectAll({ routes, middleware, problems }: FoundCalls, report: ReportRoute): FoundCalls {
  const calls = [...middleware, ...routes].map(({ call }) => call);
  return { routes: [], middleware: [], problems: [...problems, ...calls.map(report)] };
}
