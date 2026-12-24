import type { RouteModel } from "../../models/index.js";
import { writeComment, writeCommentLine, writeString, writeValue } from "../csharp/index.js";
import { nameMethod } from "../names/index.js";
import { fillTemplate, findIndent, readTemplate } from "../templates/index.js";

/** The method of a controller that answers one route. */
export function writeAction(
  { method, path, response, source, comments }: RouteModel,
  action: string,
): string {
  const template = readTemplate("Action.cs");
  const commentIndent = findIndent(template, "source");
  return fillTemplate(template, {
    source: writeComment(`${source.file}:${String(source.line)}`),
    comments: comments.map((line) => writeCommentLine(line, commentIndent)).join(""),
    method: nameMethod(method),
    path: writeString(path),
    action,
    result: writeResult(response, findIndent(template, "result")),
  });
}

function writeResult({ status, body }: RouteModel["response"], indent: string): string {
  const start = status === 200 ? "Ok(" : `StatusCode(${String(status)}, `;
  return `${start}${writeValue(body, indent, `return ${start}`)})`;
}
