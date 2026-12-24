import { buildReport, type ProjectAnalysis } from "./build-report.js";
import { collectReachableRoutes } from "./interference/index.js";
import { listParts } from "./inventory/index.js";
import { loadProject } from "./project/index.js";
import { collectRoutes, placeMiddleware } from "./routes/index.js";
import { scanProject } from "./scan/index.js";

/** Reads the routes of an Express project, reports what it cannot convert, and lists every part. */
export function analyzeProject(folder: string): ProjectAnalysis {
  const project = loadProject(folder);
  const scan = scanProject(project);
  const found = collectRoutes(scan, project);
  const { routes, middleware, problems } = collectReachableRoutes(found, scan, project);
  const placed = placeMiddleware(middleware, found.routes, found.bodyParsers[0]);
  const report = buildReport(
    { routes, middleware: placed },
    [...scan.problems, ...found.problems, ...problems],
    project.root,
  );
  const [appCall] = scan.appCalls;
  return {
    ...report,
    ...(found.requestBody && { requestBody: found.requestBody }),
    ...(appCall && {
      parts: listParts(appCall.app.getSourceFile(), { project, bodyParsers: found.bodyParsers }),
    }),
  };
}
