import type { GeneratedFile, RouteModel } from "../../models/index.js";
import { writeComment, writeString, writeValue } from "../csharp/index.js";
import { fillTemplate, readTemplate } from "../templates/index.js";
import type { ControllerGroup } from "./group-routes.js";
import { nameActions } from "./name-actions.js";

/** The indents of the action and of its statement in Action.cs. */
const ACTION_INDENT = " ".repeat(4);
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

function writeAction({ path, response, source, comments }: RouteModel, action: string): string {
  return fillTemplate(readTemplate("Action.cs"), {
    source: writeComment(`${source.file}:${String(source.line)}`),
    comments: comments.map(writeCommentLine).join(""),
    path: writeString(path),
    action,
    result: writeResult(response),
  });
}

/** An empty line stays, so that paragraphs do not run together. */
function writeCommentLine(line: string): string {
  return `${`${ACTION_INDENT}// ${writeComment(line)}`.trimEnd()}\n`;
}

function writeResult({ status, body }: RouteModel["response"]): string {
  const start = status === 200 ? "Ok(" : `StatusCode(${String(status)}, `;
  return `${start}${writeValue(body, STATEMENT_INDENT, `return ${start}`)})`;
}
