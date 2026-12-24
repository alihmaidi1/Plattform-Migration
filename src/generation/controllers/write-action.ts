import {
  findParameterNames,
  isParameter,
  type Input,
  type RouteModel,
} from "../../models/index.js";
import { findQueryInputs } from "../behavior/index.js";
import { writeComment, writeCommentLine, writePropertyName, writeString } from "../csharp/index.js";
import { type NamedInput, nameInputs, nameMethod } from "../names/index.js";
import { fillTemplate, findIndent, readTemplate } from "../templates/index.js";
import { writeSteps } from "./write-steps.js";

/** The method of a controller that answers one route. */
export function writeAction(route: RouteModel, action: string): string {
  const { method, path, source, comments } = route;
  const template = readTemplate("Action.cs");
  const commentIndent = findIndent(template, "source");
  const inputs = nameInputs([...findPathInputs(path), ...findQueryInputs(route.steps)]);
  return fillTemplate(template, {
    source: writeComment(`${source.file}:${String(source.line)}`),
    comments: comments.map((line) => writeCommentLine(line, commentIndent)).join(""),
    method: nameMethod(method),
    path: writeString(writeRoutePath(path, inputs)),
    action,
    parameters: inputs.filter(isFromPath).map(writeParameter).join(", "),
    body: writeBody(route, inputs, findIndent(template, "body")),
  });
}

function findPathInputs(path: string): Input[] {
  return findParameterNames(path).map((name) => ({ kind: "input", from: "path", name }));
}

/** ASP.NET Core connects a parameter of the method to the part of the path with its name. */
function writeRoutePath(path: string, inputs: readonly NamedInput[]): string {
  const names = inputs.filter(isFromPath).map(({ name }) => `{${name}}`);
  return path
    .split("/")
    .map((segment) => (isParameter(segment) ? names.shift() : segment))
    .join("/");
}

function isFromPath({ input }: NamedInput): boolean {
  return input.from === "path";
}

function writeParameter({ name }: NamedInput): string {
  return `string ${writePropertyName(name)}`;
}

function writeBody({ steps }: RouteModel, inputs: readonly NamedInput[], indent: string): string {
  const writeInput = ({ from, name }: Input) => {
    const found = inputs.find(({ input }) => input.from === from && input.name === name);
    if (!found) throw new Error(`The route has no value ${name} in its ${from}`);
    return writePropertyName(found.name);
  };
  const reads = inputs
    .filter((input) => !isFromPath(input))
    .map(
      ({ input }) => `var ${writeInput(input)} = Request.ReadQuery(${writeString(input.name)});`,
    );
  const code = writeSteps(steps, indent, writeInput);
  return reads.length === 0 ? code : `${reads.join(`\n${indent}`)}\n\n${indent}${code}`;
}
