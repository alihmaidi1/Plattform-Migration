import type { GeneratedFile } from "../../models/index.js";
import { usesQuery } from "../behavior/index.js";
import { nameActions } from "../names/index.js";
import { fillTemplate, readTemplate } from "../templates/index.js";
import type { ControllerGroup } from "./group-routes.js";
import { writeAction } from "./write-action.js";

export function writeController(project: string, { name, routes }: ControllerGroup): GeneratedFile {
  const actions = nameActions(name, routes).map(({ route, action }) => writeAction(route, action));
  const content = fillTemplate(readTemplate("Controller.cs"), {
    // A query value is read with a method of the generated project.
    usings: routes.some(usesQuery) ? `using ${project}.Support;\n` : "",
    project,
    controller: name,
    actions: actions.join("\n"),
  });
  return { path: `Controllers/${name}.cs`, content };
}
