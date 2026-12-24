import {
  buildAskSteps,
  type Diagnostic,
  type GeneratedFile,
  type MiddlewareModel,
  type RequestBody,
  type RouteModel,
} from "../models/index.js";
import { groupRoutes, writeController } from "./controllers/index.js";
import { collectFunctionClasses, findMethodNames, writeFunctionClass } from "./functions/index.js";
import { collectDataClasses, findDataNames, writeDataClass, writeModels } from "./lists/index.js";
import { nameProject } from "./names/index.js";
import { collectRepeatableMiddleware, collectRepeatableRoutes } from "./problems/index.js";
import { writeSetup } from "./setup/index.js";
import { readTemplate } from "./templates/index.js";

export interface GeneratedProject {
  files: GeneratedFile[];
  /** The routes that the files contain. */
  routes: RouteModel[];
  /** The middleware that the files contain. */
  middleware: MiddlewareModel[];
  /** The routes and middleware that ASP.NET Core cannot answer in the same way. */
  diagnostics: Diagnostic[];
}

/** Writes an ASP.NET Core project as text. Nothing is saved to the disk. */
export function generateProject(
  sourceName: string,
  allRoutes: readonly RouteModel[],
  requestBody?: RequestBody,
  allMiddleware: readonly MiddlewareModel[] = [],
): GeneratedProject {
  const covered = collectRepeatableMiddleware(allMiddleware, allRoutes);
  const { middleware } = covered;
  const { routes, diagnostics } = collectRepeatableRoutes(covered.routes);
  const project = nameProject(sourceName);
  const steps = [
    ...middleware.flatMap(({ calls }) => buildAskSteps(calls)),
    ...routes.flatMap((route) => route.steps),
  ];
  const dataClasses = collectDataClasses(project, steps);
  const classes = collectFunctionClasses(
    project,
    steps,
    dataClasses.map(({ name }) => name),
  );
  const names = { methods: findMethodNames(classes), ...findDataNames(dataClasses) };
  const files = [
    { path: `${project}.csproj`, content: readTemplate("Project.csproj") },
    ...writeSetup(project, { routes, steps, middleware, requestBody, methods: names.methods }),
    ...groupRoutes(routes).map((group) => writeController(project, group, names)),
    ...dataClasses.map((dataClass) => writeDataClass(project, dataClass)),
    ...writeModels(project, dataClasses),
    ...classes.map((functionClass) => writeFunctionClass(project, functionClass, names)),
  ];
  return {
    files: files.sort((a, b) => (a.path < b.path ? -1 : 1)),
    routes,
    middleware,
    diagnostics: [...covered.diagnostics, ...diagnostics],
  };
}
