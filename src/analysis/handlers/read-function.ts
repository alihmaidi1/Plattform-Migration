import { isDeepStrictEqual } from "node:util";
import ts from "typescript";
import {
  findKinds,
  findList,
  type FunctionModel,
  type NamedValue,
  type SourceLocation,
  type Step,
  type Value,
  type ValueKind,
} from "../../models/index.js";
import {
  failure,
  type Problem,
  reportFunctionForm,
  reportMixedResult,
  reportOtherRoles,
  reportRecursion,
  reportUnreadFunction,
  type Result,
  success,
} from "../problems/index.js";
import { canReadFile, locate, type SourceProject } from "../project/index.js";
import { createProjectScope } from "./create-project-scope.js";
import { describeFunction } from "./describe-function.js";
import type { FoundFunction, FunctionNode } from "./find-function.js";
import type { FunctionReader } from "./function-reader.js";
import type { FunctionScope, GivenArguments } from "./function-scope.js";
import { isPlainParameter } from "./is-plain-parameter.js";
import { readBody } from "./read-body.js";
import { addGivenValues, findGiven } from "./given-values.js";

/**
 * Reads a function that computes a value, or that answers when it gets the response. `callers` are
 * the functions that are being read.
 */
export function readCalledFunction(
  found: FoundFunction,
  { roles, values }: GivenArguments,
  reader: FunctionReader,
  callers: readonly ts.Node[] = [],
): Result<FunctionModel> {
  const owner = { name: found.name, source: findSource(found, reader.project) };
  addGivenValues(reader.given, owner, values);
  const known = reader.known.get(found.node);
  // As middleware, it has no other parameters than the request, the response and next.
  const isOther = reader.knownMiddleware.has(found.node) && values.length > 0;
  if (isOther || (known && !isDeepStrictEqual(known.roles, roles))) {
    return failure(reportOtherRoles(found.node));
  }
  const result = known?.result ?? readNewFunction(found, roles, reader, callers);
  reader.known.set(found.node, { roles, result });
  return result;
}

function readNewFunction(
  found: FoundFunction,
  roles: GivenArguments["roles"],
  reader: FunctionReader,
  callers: readonly ts.Node[],
): Result<FunctionModel> {
  const { node, name } = found;
  const { project } = reader;
  const problem = findFormProblem(node, project, callers);
  if (problem) return failure(problem);

  const symbols = node.parameters.map((parameter) =>
    project.checker.getSymbolAtLocation(parameter.name),
  );
  const parameters = findParameters(found, roles, reader);
  const response = symbols[roles.indexOf("response")];
  const steps = readBody({
    owner: node,
    request: symbols[roles.indexOf("request")],
    response,
    next: undefined,
    pathParameters: "any",
    parameters: findParameterSymbols(symbols, parameters),
    ...createProjectScope(reader),
    readFunction: (called, given) => readCalledFunction(called, given, reader, [...callers, node]),
  });
  if (!steps.ok) return steps;
  const result = readResult(steps.value, node);
  if (!result.ok) return result;
  return success({
    name,
    parameters: parameters.filter((parameter) => parameter !== undefined),
    steps: steps.value,
    ...result.value,
    ...(roles.includes("request") ? { getsRequest: true } : {}),
    ...(response ? { givesAnswers: true } : {}),
    ...describeFunction(found, project),
  });
}

/** The parameters that hold a value, each one at the index of its `ArgumentRole`. */
function findParameters(
  found: FoundFunction,
  roles: GivenArguments["roles"],
  { given, project }: FunctionReader,
): (NamedValue | undefined)[] {
  const owner = { name: found.name, source: findSource(found, project) };
  let index = 0;
  return found.node.parameters.map(({ name }, place) =>
    roles[place] === "value"
      ? { kind: "named", name: name.getText(), ...findGiven(given, owner, index++) }
      : undefined,
  );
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
  symbols: readonly (ts.Symbol | undefined)[],
  parameters: readonly (NamedValue | undefined)[],
): FunctionScope["parameters"] {
  const values = new Map<ts.Symbol, NamedValue>();
  for (const [index, symbol] of symbols.entries()) {
    const parameter = parameters[index];
    if (symbol && parameter) values.set(symbol, parameter);
  }
  return values;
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
