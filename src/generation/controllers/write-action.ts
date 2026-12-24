import {
  findParameterNames,
  type Input,
  isParameter,
  type RouteModel,
  type SourceLocation,
} from "../../models/index.js";
import { findKeptValues, findReadInputs, findSearchItems } from "../behavior/index.js";
import {
  createNames,
  type Names,
  type ProjectNames,
  writeComment,
  writeCommentLine,
  writeSteps,
  writeString,
} from "../csharp/index.js";
import { nameMethod, nameVariables, type Variable } from "../names/index.js";
import { fillTemplate, findIndent, readTemplate } from "../templates/index.js";

/** The method of a controller that answers one route. */
export function writeAction(route: RouteModel, action: string, project: ProjectNames): string {
  const { method, path, source, handler, comments, steps } = route;
  const template = readTemplate("Action.cs");
  const commentIndent = findIndent(template, "source");
  const pathInputs = findPathInputs(path);
  const values = [
    ...pathInputs,
    ...findReadInputs(steps),
    ...findKeptValues(steps),
    ...findSearchItems(steps),
  ];
  const variables = nameVariables(values);
  const names = createNames(variables, project);
  return fillTemplate(template, {
    source: writeComment([source, ...(handler ? [handler] : [])].map(formatPlace).join(", ")),
    comments: comments.map((line) => writeCommentLine(line, commentIndent)).join(""),
    method: nameMethod(method),
    path: writeString(writeRoutePath(path, variables)),
    action,
    parameters: pathInputs.map((input) => `string ${names.findVariable(input)}`).join(", "),
    body: writeBody(route, names, findIndent(template, "body")),
  });
}

function formatPlace({ file, line }: SourceLocation): string {
  return `${file}:${String(line)}`;
}

function findPathInputs(path: string): Input[] {
  return findParameterNames(path).map((name) => ({ kind: "input", from: "path", name }));
}

/** ASP.NET Core connects a parameter of the method to the part of the path with its name. */
function writeRoutePath(path: string, variables: readonly Variable[]): string {
  // The values of the path come first.
  const names = variables.map(({ name }) => `{${name}}`);
  return path
    .split("/")
    .map((segment) => (isParameter(segment) ? names.shift() : segment))
    .join("/");
}

function writeBody({ steps }: RouteModel, names: Names, indent: string): string {
  const reads = findReadInputs(steps).map((input) => {
    const read = input.from === "body" ? "ReadBody()" : `ReadQuery(${writeString(input.name)})`;
    return `var ${names.findVariable(input)} = Request.${read};`;
  });
  const code = writeSteps(steps, indent, names);
  if (reads.length === 0) return code;
  // Variables stand together, before the empty line.
  const gap = steps[0]?.kind === "keep" ? "\n" : "\n\n";
  return `${reads.join(`\n${indent}`)}${gap}${indent}${code}`;
}
