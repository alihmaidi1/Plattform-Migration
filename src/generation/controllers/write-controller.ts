import type { GeneratedFile, RouteModel } from "../../models/index.js";
import { writeComment, writeString, writeValue } from "../csharp/index.js";
import { fillTemplate, findIndent, readTemplate } from "../templates/index.js";
import type { ControllerGroup } from "./group-routes.js";
import { nameActions } from "./name-actions.js";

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
  const template = readTemplate("Action.cs");
  const commentIndent = findIndent(template, "source");
  return fillTemplate(template, {
    source: writeComment(`${source.file}:${String(source.line)}`),
    comments: comments.map((line) => writeCommentLine(line, commentIndent)).join(""),
    path: writeString(path),
    action,
    result: writeResult(response, findIndent(template, "result")),
  });
}

/** An empty line stays, so that paragraphs do not run together. */
function writeCommentLine(line: string, indent: string): string {
  return `${`${indent}// ${writeComment(line)}`.trimEnd()}\n`;
}

function writeResult({ status, body }: RouteModel["response"], indent: string): string {
  const start = status === 200 ? "Ok(" : `StatusCode(${String(status)}, `;
  return `${start}${writeValue(body, indent, `return ${start}`)})`;
}
