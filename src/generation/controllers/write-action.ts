import {
  findParameterNames,
  type Input,
  isParameter,
  type RouteModel,
  type SourceLocation,
  findBody,
} from "../../models/index.js";
import {
  findAskedAnswers,
  findKeptValues,
  findReadInputs,
  findSearchItems,
} from "../behavior/index.js";
import {
  createNames,
  type Names,
  type ProjectNames,
  writeComment,
  writeCommentLine,
  writeParameters,
  writeSteps,
  writeWithReads,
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
  const body = findBody(steps);
  const values = [
    ...pathInputs,
    ...(body ? [body] : []),
    ...findReadInputs(steps),
    ...findKeptValues(steps),
    ...findSearchItems(steps),
    ...findAskedAnswers(steps),
  ];
  const variables = nameVariables(values);
  const names = createNames(variables, project, true);
  return fillTemplate(template, {
    source: writeComment([source, ...(handler ? [handler] : [])].map(formatPlace).join(", ")),
    comments: comments.map((line) => writeCommentLine(line, commentIndent)).join(""),
    method: nameMethod(method),
    path: writeString(writeRoutePath(path, variables)),
    action,
    parameters: writeParameters(body ? [...pathInputs, body] : pathInputs, names),
    body: writeBody(steps, findIndent(template, "body"), names),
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

/** The functions that may answer come first, before the handler reads anything. */
function writeBody(steps: RouteModel["steps"], indent: string, names: Names): string {
  const count = steps.filter(({ kind }) => kind === "ask").length;
  const code = writeWithReads(steps.slice(count), indent, names, "Request");
  if (count === 0) return code;
  return `${writeSteps(steps.slice(0, count), indent, names)}\n\n${indent}${code}`;
}
