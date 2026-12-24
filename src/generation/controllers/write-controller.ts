import {
  findFunctions,
  identifyDeclaration,
  type GeneratedFile,
  type RouteModel,
  findBody,
} from "../../models/index.js";
import { findFilledLists, usesStoredData, usesSupport } from "../behavior/index.js";
import type { ProjectNames } from "../csharp/index.js";
import { writeAliases } from "../lists/index.js";
import { nameActions } from "../names/index.js";
import { fillTemplate, readTemplate } from "../templates/index.js";
import type { ControllerGroup } from "./group-routes.js";
import { writeAction } from "./write-action.js";

export function writeController(
  project: string,
  { name, routes }: ControllerGroup,
  names: ProjectNames,
): GeneratedFile {
  const places = [
    ...[...names.lists.values()].map(({ place }) => place),
    ...names.counters.values(),
  ];
  const dataClasses = places.map((place) => place.split(".")[0] ?? "");
  const actions = nameActions(name, routes, dataClasses).map(({ route, action }) =>
    writeAction(route, action, names),
  );
  const content = fillTemplate(readTemplate("Controller.cs"), {
    usings: writeUsings(project, routes, names.lists),
    project,
    controller: name,
    actions: actions.join("\n"),
  });
  return { path: `Controllers/${name}.cs`, content };
}

/** The folders whose code the actions call, and the classes of the items that they make. */
function writeUsings(
  project: string,
  routes: readonly RouteModel[],
  names: ProjectNames["lists"],
): string {
  const folders = [
    ...(routes.some(({ steps }) => usesStoredData(steps)) ? ["Data"] : []),
    ...(routes.some(({ steps }) => findBody(steps)) ? ["DTOs"] : []),
    ...(routes.some(({ steps }) => findFunctions(steps).length > 0) ? ["Functions"] : []),
    ...(routes.some(({ steps }) => usesSupport(steps)) ? ["Support"] : []),
  ];
  const lists = routes.flatMap(({ steps }) => findFilledLists(steps));
  return [
    ...folders.map((folder) => `using ${project}.${folder};\n`),
    writeAliases(
      project,
      lists.map((list) => names.get(identifyDeclaration(list))?.model ?? ""),
    ),
  ].join("");
}
