import ts from "typescript";
import {
  findKinds,
  type FunctionModel,
  type NamedValue,
  REQUEST_KINDS,
  type Step,
  type ValueKind,
} from "../../models/index.js";
import { findCommentsAbove, findLostComments } from "../comments/index.js";
import {
  failure,
  type Problem,
  reportFunctionForm,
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
import { identifyParameter, type WideParameters } from "./wide-parameters.js";

/** What reading a function needs besides the function itself. */
export interface FunctionReader {
  project: SourceProject;
  wideParameters: WideParameters;
  /** Filled while functions are read, so that each one is read once. */
  known: Map<FunctionNode, Result<FunctionModel>>;
}

/** Reads a function that computes a value. `callers` are the functions that are being read. */
export function readFunction(
  found: FoundFunction,
  reader: FunctionReader,
  callers: readonly ts.Node[] = [],
): Result<FunctionModel> {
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
  const { project, wideParameters } = reader;
  const problem = findFormProblem(node, project, callers);
  if (problem) return failure(problem);

  const file = node.getSourceFile();
  const source = locate(file, node.getStart(), project.root);
  const parameters = node.parameters.map((parameter, index): NamedValue => {
    const isWide = wideParameters.has(identifyParameter({ name, source }, index));
    const can: readonly ValueKind[] = isWide ? REQUEST_KINDS : ["text"];
    return { kind: "named", name: parameter.name.getText(), can };
  });
  const steps = readBody({
    owner: node,
    request: undefined,
    response: undefined,
    pathParameters: [],
    parameters: findParameterSymbols(node, parameters, project.checker),
    project,
    readFunction: (called) => readFunction(called, reader, [...callers, node]),
  });
  if (!steps.ok) return steps;
  return success({
    name,
    parameters,
    steps: steps.value,
    result: findResultKinds(steps.value),
    source,
    comments: statements.flatMap(findCommentsAbove),
    lostComments: statements
      .flatMap((statement) => findLostComments(statement, statement))
      .map((position) => locate(file, position, project.root)),
  });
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
function findResultKinds(steps: readonly Step[]): ValueKind[] {
  const kinds = steps.flatMap((step) => {
    if (step.kind === "return") return findKinds(step.value);
    return step.kind === "decide" ? findResultKinds([...step.then, ...step.otherwise]) : [];
  });
  return [...new Set(kinds)];
}
