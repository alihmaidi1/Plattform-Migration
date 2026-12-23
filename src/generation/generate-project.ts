import type { Diagnostic, GeneratedFile, RouteModel } from "../models/index.js";
import { groupRoutes, writeController } from "./controllers/index.js";
import { nameProject } from "./names/index.js";
import { findTargetProblem } from "./problems/index.js";
import { readTemplate } from "./templates/index.js";

export interface GeneratedProject {
  files: GeneratedFile[];
  /** The routes that the files contain. */
  routes: RouteModel[];
  /** The routes that ASP.NET Core cannot answer in the same way. */
  diagnostics: Diagnostic[];
}

/** Writes an ASP.NET Core project as text. Nothing is saved to the disk. */
export function generateProject(
  sourceName: string,
  allRoutes: readonly RouteModel[],
): GeneratedProject {
  const project = nameProject(sourceName);
  const routes = allRoutes.filter((route) => !findTargetProblem(route));
  const controllers = groupRoutes(routes).map((group) => writeController(project, group));
  const files = [
    { path: `${project}.csproj`, content: readTemplate("Project.csproj") },
    { path: "Program.cs", content: readTemplate("Program.cs") },
    ...controllers,
  ];
  return {
    files: files.sort((a, b) => (a.path < b.path ? -1 : 1)),
    routes,
    diagnostics: allRoutes.flatMap((route) => findTargetProblem(route) ?? []),
  };
}
