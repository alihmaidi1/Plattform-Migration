import {
  collectSteps,
  type Diagnostic,
  type GeneratedFile,
  identifyDeclaration,
  type MiddlewareModel,
  type RequestBody,
  type RouteModel,
} from "../models/index.js";
import { readsAnyBody } from "./behavior/index.js";
import { collectBodyClasses, writeBodyClass } from "./bodies/index.js";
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
  const steps = collectSteps(routes, middleware);
  const dataClasses = collectDataClasses(project, steps);
  const classes = collectFunctionClasses(
    project,
    steps,
    dataClasses.map(({ name }) => name),
  );
  const bodyClasses = collectBodyClasses(routes, [
    project,
    ...dataClasses.flatMap(({ name, lists }) => [name, ...lists.map((list) => list.names.model)]),
  ]);
  const names = {
    methods: findMethodNames(classes),
    bodies: new Map(bodyClasses.map((one) => [identifyDeclaration(one.record), one.names])),
    ...findDataNames(dataClasses),
  };
  const files = [
    { path: `${project}.csproj`, content: readTemplate("Project.csproj") },
    ...writeSetup(project, {
      routes,
      steps,
      middleware,
      // ASP.NET Core reads a body with a class itself.
      requestBody: bodyClasses.length === 0 || readsAnyBody(steps) ? requestBody : undefined,
      bodies: bodyClasses.map(({ record }) => record),
      methods: names.methods,
    }),
    ...groupRoutes(routes).map((group) => writeController(project, group, names)),
    ...dataClasses.map((dataClass) => writeDataClass(project, dataClass)),
    ...bodyClasses.map((bodyClass) => writeBodyClass(project, bodyClass)),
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
