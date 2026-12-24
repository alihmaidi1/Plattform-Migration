import { findFunctions, type GeneratedFile, type RouteModel } from "../../models/index.js";
import { usesStoredLists, usesSupport } from "../behavior/index.js";
import type { ProjectNames } from "../csharp/index.js";
import { nameActions } from "../names/index.js";
import { fillTemplate, readTemplate } from "../templates/index.js";
import type { ControllerGroup } from "./group-routes.js";
import { writeAction } from "./write-action.js";

export function writeController(
  project: string,
  { name, routes }: ControllerGroup,
  names: ProjectNames,
): GeneratedFile {
  const dataClasses = [...names.lists.values()].map(({ place }) => place.split(".")[0] ?? "");
  const actions = nameActions(name, routes, dataClasses).map(({ route, action }) =>
    writeAction(route, action, names),
  );
  const content = fillTemplate(readTemplate("Controller.cs"), {
    usings: writeUsings(project, routes),
    project,
    controller: name,
    actions: actions.join("\n"),
  });
  return { path: `Controllers/${name}.cs`, content };
}

/** The folders of the generated project whose methods the actions call. */
function writeUsings(project: string, routes: readonly RouteModel[]): string {
  const folders = [
    ...(routes.some(({ steps }) => usesStoredLists(steps)) ? ["Data"] : []),
    ...(routes.some(({ steps }) => findFunctions(steps).length > 0) ? ["Functions"] : []),
    ...(routes.some(({ steps }) => usesSupport(steps)) ? ["Support"] : []),
  ];
  return folders.map((folder) => `using ${project}.${folder};\n`).join("");
}
