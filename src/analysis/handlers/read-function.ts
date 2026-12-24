import ts from "typescript";
import {
  findKinds,
  type FunctionCall,
  findList,
  type FunctionModel,
  type NamedValue,
  type SourceLocation,
  type Step,
  type Value,
  type ValueKind,
} from "../../models/index.js";
import { findCommentsAbove, findLostComments } from "../comments/index.js";
import {
  failure,
  type Problem,
  reportFunctionForm,
  reportMixedResult,
  reportRecursion,
  reportUnreadFunction,
  type Result,
  success,
} from "../problems/index.js";
import { canReadFile, locate, type SourceProject } from "../project/index.js";
import type { FoundFunction, FunctionNode } from "./find-function.js";
import type { FunctionScope } from "./function-scope.js";
import { isPlainParameter } from "./is-plain-parameter.js";
import { readBody } from "./read-body.js";
import { addGivenValues, findGiven, type GivenValues } from "./given-values.js";
import { type KnownLists, readKnownList } from "./read-known-list.js";
import { readCondition } from "./read-condition.js";

/** What reading a function needs besides the function itself. */
export interface FunctionReader {
  project: SourceProject;
  /** Filled while calls are read, also those of routes that are not converted. */
  given: GivenValues;
  /** Filled while lists are read, so that each one is read once. */
  lists: KnownLists;
  /** True when the project reads JSON bodies. */
  hasBody: boolean;
  /** Filled while functions are read, so that each one is read once. */
  known: Map<FunctionNode, Result<FunctionModel>>;
}

/** Reads a function that computes a value. `callers` are the functions that are being read. */
export function readCalledFunction(
  found: FoundFunction,
  values: FunctionCall["arguments"],
  reader: FunctionReader,
  callers: readonly ts.Node[] = [],
): Result<FunctionModel> {
  const owner = { name: found.name, source: findSource(found, reader.project) };
  addGivenValues(reader.given, owner, values);
  const result = reader.known.get(found.node) ?? readNewFunction(found, reader, callers);
  reader.known.set(found.node, result);
  return result;
}

function readNewFunction(
  found: FoundFunction,
  reader: FunctionReader,
  callers: readonly ts.Node[],
): Result<FunctionModel> {
  const { node, statements, name } = found;
  const { project } = reader;
  const problem = findFormProblem(node, project, callers);
  if (problem) return failure(problem);

  const file = node.getSourceFile();
  const source = findSource(found, project);
  const parameters = readParameters(found, reader);
  const steps = readBody({
    owner: node,
    request: undefined,
    response: undefined,
    hasBody: reader.hasBody,
    pathParameters: [],
    parameters: findParameterSymbols(node, parameters, project.checker),
    kept: new Map(),
    project,
    readList: (list) => readKnownList(list, reader),
    readCondition,
    readFunction: (called, values) =>
      readCalledFunction(called, values, reader, [...callers, node]),
  });
  if (!steps.ok) return steps;
  const result = readResult(steps.value, node);
  if (!result.ok) return result;
  return success({
    name,
    parameters,
    steps: steps.value,
    ...result.value,
    source,
    comments: statements.flatMap(findCommentsAbove),
    lostComments: statements
      .flatMap((statement) => findLostComments(statement, statement))
      .map((position) => locate(file, position, project.root)),
  });
}

function readParameters(found: FoundFunction, { given, project }: FunctionReader): NamedValue[] {
  const owner = { name: found.name, source: findSource(found, project) };
  return found.node.parameters.map(({ name }, index) => ({
    kind: "named",
    name: name.getText(),
    ...findGiven(given, owner, index),
  }));
}

/** What the function gives back. An item of a list cannot share a type with anything else. */
function readResult(
  steps: readonly Step[],
  node: FunctionNode,
): Result<Pick<FunctionModel, "result" | "resultList">> {
  const values = findResults(steps);
  const result = [...new Set(values.flatMap(findKinds))];
  const [resultList, second] = new Set(values.flatMap((value) => findList(value) ?? []));
  const isItem = result.includes("item") || result.includes("items");
  const isMixed = second !== undefined || result.filter((kind) => !isEmpty(kind)).length > 1;
  return isItem && isMixed ? failure(reportMixedResult(node)) : success({ result, resultList });
}

function findSource({ node }: FoundFunction, { root }: SourceProject): SourceLocation {
  return locate(node.getSourceFile(), node.getStart(), root);
}

function findFormProblem(
  node: FunctionNode,
  project: SourceProject,
  callers: readonly ts.Node[],
): Problem | undefined {
  if (!canReadFile(node.getSourceFile(), project)) return reportUnreadFunction(node);
  if (callers.includes(node)) return reportRecursion(node);
  const isAsync = node.modifiers?.some(({ kind }) => kind === ts.SyntaxKind.AsyncKeyword) ?? false;
  const isPlain = !isAsync && !node.asteriskToken && node.parameters.every(isPlainParameter);
  return isPlain ? undefined : reportFunctionForm(node);
}

function findParameterSymbols(
  node: FunctionNode,
  parameters: readonly NamedValue[],
  checker: ts.TypeChecker,
): FunctionScope["parameters"] {
  const symbols = new Map<ts.Symbol, NamedValue>();
  for (const [index, parameter] of parameters.entries()) {
    const name = node.parameters[index]?.name;
    const symbol = name && checker.getSymbolAtLocation(name);
    if (symbol) symbols.set(symbol, parameter);
  }
  return symbols;
}

/** What the function can give back, over every way through it. */
function findResults(steps: readonly Step[]): Value[] {
  return steps.flatMap((step) => {
    if (step.kind === "return") return [step.value];
    return step.kind === "decide" ? findResults([...step.then, ...step.otherwise]) : [];
  });
}

function isEmpty(kind: ValueKind): boolean {
  return kind === "missing" || kind === "null";
}
