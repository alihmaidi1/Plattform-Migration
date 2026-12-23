import type { GeneratedFile, RouteModel } from "../../models/index.js";
import { writeComment, writeString, writeValue } from "../csharp/index.js";
import { fillTemplate, readTemplate } from "../templates/index.js";
import type { ControllerGroup } from "./group-routes.js";
import { nameActions } from "./name-actions.js";

/** The indent of the statement in Action.cs. */
const STATEMENT_INDENT = " ".repeat(8);

export function writeController(project: string, { name, routes }: ControllerGroup): GeneratedFile {
  const actions = nameActions(name, routes).map(({ route, action }) => writeAction(route, action));
  const content = fillTemplate(readTemplate("Controller.cs"), {
    project,
    controller: name,
    actions: actions.join("\n"),
  });
  return { path: `Controllers/${name}.cs`, content };
}

function writeAction({ path, response, source }: RouteModel, action: string): string {
  return fillTemplate(readTemplate("Action.cs"), {
    source: writeComment(`${source.file}:${String(source.line)}`),
    path: writeString(path),
    action,
    result: writeResult(response),
  });
}

function writeResult({ status, body }: RouteModel["response"]): string {
  const value = writeValue(body, STATEMENT_INDENT);
  return status === 200 ? `Ok(${value})` : `StatusCode(${String(status)}, ${value})`;
}
