import type { Diagnostic, GeneratedFile, RequestBody, RouteModel } from "../models/index.js";
import { groupRoutes, writeController } from "./controllers/index.js";
import { collectFunctionClasses, findMethodNames, writeFunctionClass } from "./functions/index.js";
import { collectDataClasses, findListNames, writeDataClass, writeModels } from "./lists/index.js";
import { nameProject } from "./names/index.js";
import { collectRepeatableRoutes } from "./problems/index.js";
import { writeSetup } from "./setup/index.js";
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
  requestBody?: RequestBody,
): GeneratedProject {
  const { routes, diagnostics } = collectRepeatableRoutes(allRoutes);
  const project = nameProject(sourceName);
  const dataClasses = collectDataClasses(project, routes);
  const classes = collectFunctionClasses(
    project,
    routes,
    dataClasses.map(({ name }) => name),
  );
  const names = { methods: findMethodNames(classes), lists: findListNames(dataClasses) };
  const files = [
    { path: `${project}.csproj`, content: readTemplate("Project.csproj") },
    ...writeSetup(project, routes, requestBody),
    ...groupRoutes(routes).map((group) => writeController(project, group, names)),
    ...dataClasses.map((dataClass) => writeDataClass(project, dataClass)),
    ...writeModels(project, dataClasses),
    ...classes.map((functionClass) => writeFunctionClass(project, functionClass, names)),
  ];
  return {
    files: files.sort((a, b) => (a.path < b.path ? -1 : 1)),
    routes,
    diagnostics,
  };
}
