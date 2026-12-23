import { buildReport, type ProjectAnalysis } from "./build-report.js";
import { collectUnaffectedRoutes } from "./interference/index.js";
import { loadProject } from "./project/index.js";
import { collectRoutes } from "./routes/index.js";
import { scanProject } from "./scan/index.js";

/** Reads the routes of an Express project and reports everything it cannot convert. */
export function analyzeProject(folder: string): ProjectAnalysis {
  const project = loadProject(folder);
  const scan = scanProject(project);
  const found = collectRoutes(scan, project.checker);
  const { routes, problems } = collectUnaffectedRoutes(found.routes, scan, project);
  return buildReport(routes, [...scan.problems, ...found.problems, ...problems], project.root);
}
