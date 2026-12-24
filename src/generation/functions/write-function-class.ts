import type { FunctionModel, GeneratedFile } from "../../models/index.js";
import { findKeptValues, usesQueryValues } from "../behavior/index.js";
import {
  createNames,
  type MethodNames,
  writeComment,
  writeCommentLine,
  writeSteps,
  writeType,
} from "../csharp/index.js";
import { nameVariables } from "../names/index.js";
import { fillTemplate, findIndent, readTemplate } from "../templates/index.js";
import type { FunctionClass } from "./collect-function-classes.js";

/** Writes the class for the functions of one source file. */
export function writeFunctionClass(
  project: string,
  { name, functions }: FunctionClass,
  methods: MethodNames,
): GeneratedFile {
  const needsSupport = functions.some(({ called }) => usesQueryValues(called.steps));
  const ownMethods = shortenNames(methods, name);
  const content = fillTemplate(readTemplate("Functions.cs"), {
    usings: needsSupport ? `using ${project}.Support;\n\n` : "",
    project,
    name,
    functions: functions
      .map(({ called, method }) => writeFunction(called, method, ownMethods))
      .join("\n"),
  });
  return { path: `Functions/${name}.cs`, content };
}

/** Inside its class, a method needs no class name in front of it. */
function shortenNames(methods: MethodNames, className: string): MethodNames {
  const start = `${className}.`;
  return new Map(
    [...methods].map(([id, method]) => [
      id,
      method.startsWith(start) ? method.slice(start.length) : method,
    ]),
  );
}

function writeFunction(called: FunctionModel, method: string, methods: MethodNames): string {
  const { parameters, steps, result, source, comments } = called;
  const template = readTemplate("Function.cs");
  const commentIndent = findIndent(template, "source");
  const names = createNames(nameVariables([...parameters, ...findKeptValues(steps)]), methods);
  return fillTemplate(template, {
    source: writeComment(`${source.file}:${String(source.line)}`),
    comments: comments.map((line) => writeCommentLine(line, commentIndent)).join(""),
    type: writeType(result),
    method,
    parameters: parameters
      .map((parameter) => `${writeType(parameter.can)} ${names.findVariable(parameter)}`)
      .join(", "),
    body: writeSteps(steps, findIndent(template, "body"), names),
  });
}
