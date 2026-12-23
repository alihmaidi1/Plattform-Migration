import { buildReport, type ProjectAnalysis } from "./build-report.js";
import { loadProject } from "./project/index.js";
import { collectRoutes } from "./routes/index.js";
import { scanFiles } from "./scan-files.js";

/** Reads the routes of an Express project and reports everything it cannot convert. */
export function analyzeProject(folder: string): ProjectAnalysis {
  const project = loadProject(folder);
  const scan = scanFiles(project);
  const { routes, problems } = collectRoutes(scan, project.checker);
  return buildReport(routes, [...scan.problems, ...problems], project.root);
}
