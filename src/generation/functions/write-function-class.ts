import {
  type FunctionModel,
  type GeneratedFile,
  identifyDeclaration,
  type ListModel,
  type ValueKind,
} from "../../models/index.js";
import {
  findFilledLists,
  findKeptValues,
  findSearchItems,
  usesStoredData,
  usesSupport,
} from "../behavior/index.js";
import {
  createNames,
  type MethodNames,
  type ProjectNames,
  writeComment,
  writeCommentLine,
  writeSteps,
  writeType,
} from "../csharp/index.js";
import { writeAliases } from "../lists/index.js";
import { nameVariables } from "../names/index.js";
import { fillTemplate, findIndent, readTemplate } from "../templates/index.js";
import type { FunctionClass } from "./collect-function-classes.js";

/** Writes the class for the functions of one source file. */
export function writeFunctionClass(
  project: string,
  { name, functions }: FunctionClass,
  { methods, ...data }: ProjectNames,
): GeneratedFile {
  const names = { methods: shortenNames(methods, name), ...data };
  const content = fillTemplate(readTemplate("Functions.cs"), {
    usings: writeUsings(project, functions, data.lists),
    project,
    name,
    functions: functions
      .map(({ called, method }) => writeFunction(called, method, names))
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

/** The folders whose code the functions call, and the classes of the items that they use. */
function writeUsings(
  project: string,
  functions: FunctionClass["functions"],
  names: ProjectNames["lists"],
): string {
  const steps = functions.flatMap(({ called }) => called.steps);
  const folders = [
    ...(usesStoredData(steps) ? ["Data"] : []),
    ...(usesSupport(steps) ? ["Support"] : []),
  ];
  const lists = functions
    .flatMap(({ called }) => [
      called.resultList,
      ...called.parameters.map(({ list }) => list),
      ...findFilledLists(called.steps),
    ])
    .flatMap((list) => (list ? [names.get(identifyDeclaration(list))?.model ?? ""] : []));
  const usings = [
    ...folders.map((folder) => `using ${project}.${folder};\n`),
    writeAliases(project, lists),
  ].join("");
  return usings && `${usings}\n`;
}

function writeFunction(called: FunctionModel, method: string, project: ProjectNames): string {
  const { parameters, steps, source, comments } = called;
  const template = readTemplate("Function.cs");
  const commentIndent = findIndent(template, "source");
  const values = [...parameters, ...findKeptValues(steps), ...findSearchItems(steps)];
  const names = createNames(nameVariables(values), project);
  const writeTypeOf = (can: readonly ValueKind[], list: ListModel | undefined) =>
    writeType(can, list && names.findList(list).model);
  return fillTemplate(template, {
    source: writeComment(`${source.file}:${String(source.line)}`),
    comments: comments.map((line) => writeCommentLine(line, commentIndent)).join(""),
    type: writeTypeOf(called.result, called.resultList),
    method,
    parameters: parameters
      .map(
        (parameter) =>
          `${writeTypeOf(parameter.can, parameter.list)} ${names.findVariable(parameter)}`,
      )
      .join(", "),
    body: writeSteps(steps, findIndent(template, "body"), names),
  });
}
