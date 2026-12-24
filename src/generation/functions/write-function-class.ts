import {
  type FunctionModel,
  type GeneratedFile,
  identifyDeclaration,
  type RecordModel,
  type ValueKind,
} from "../../models/index.js";
import {
  buildsAnswers,
  findFilledLists,
  findKeptValues,
  findPassedInputs,
  findReadInputs,
  findSearchItems,
  mayPass,
  usesStoredData,
  usesSupport,
} from "../behavior/index.js";
import {
  createNames,
  type MethodNames,
  type ProjectNames,
  writeComment,
  writeCommentLine,
  writeParameters,
  writeWithReads,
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
    usings: writeUsings(project, functions, data),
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
  { lists, bodies }: Pick<ProjectNames, "lists" | "bodies">,
): string {
  const steps = functions.flatMap(({ called }) => called.steps);
  const records = functions.flatMap(({ called }) => [
    ...findUsedRecords(called),
    ...findFilledLists(called.steps),
  ]);
  const folders = [
    ...(usesStoredData(steps) ? ["Data"] : []),
    ...(records.some((record) => bodies.has(identifyDeclaration(record))) ? ["DTOs"] : []),
    ...(usesSupport(steps) || functions.some(({ called }) => buildsAnswers(called))
      ? ["Support"]
      : []),
  ];
  const models = records.flatMap((record) => lists.get(identifyDeclaration(record))?.model ?? []);
  const usings = [
    ...(functions.some(({ called }) => called.givesAnswers)
      ? ["using Microsoft.AspNetCore.Mvc;\n"]
      : []),
    ...folders.map((folder) => `using ${project}.${folder};\n`),
    writeAliases(project, models),
  ].join("");
  return usings && `${usings}\n`;
}

/** The records whose classes stand between the brackets of the function or in front of its name. */
function findUsedRecords({ parameters, steps, resultRecord }: FunctionModel): RecordModel[] {
  const all = [
    resultRecord,
    ...parameters.map(({ record }) => record),
    ...findPassedInputs(steps).map(({ record }) => record),
  ];
  return all.filter((record) => record !== undefined);
}

function writeFunction(called: FunctionModel, method: string, project: ProjectNames): string {
  const { parameters, steps, source, comments } = called;
  const template = readTemplate("Function.cs");
  const commentIndent = findIndent(template, "source");
  const passed = called.getsRequest ? findPassedInputs(steps) : [];
  const values = [
    ...parameters,
    ...passed,
    ...findReadInputs(steps),
    ...findKeptValues(steps),
    ...findSearchItems(steps),
  ];
  const names = createNames(nameVariables(values, called.getsRequest && ["request"]), project);
  const writeTypeOf = (can: readonly ValueKind[], record: RecordModel | undefined) =>
    writeType(can, record && names.findRecord(record).model);
  return fillTemplate(template, {
    source: writeComment(`${source.file}:${String(source.line)}`),
    comments: comments.map((line) => writeCommentLine(line, commentIndent)).join(""),
    type: called.givesAnswers
      ? `IActionResult${mayPass(called) ? "?" : ""}`
      : writeTypeOf(called.result, called.resultRecord),
    method,
    parameters: [
      ...(called.getsRequest ? ["HttpRequest request"] : []),
      ...(passed.length > 0 ? [writeParameters(passed, names)] : []),
      ...parameters.map(
        (parameter) =>
          `${writeTypeOf(parameter.can, parameter.record)} ${names.findVariable(parameter)}`,
      ),
    ].join(", "),
    body: writeWithReads(steps, findIndent(template, "body"), names, "request"),
  });
}
