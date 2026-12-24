import ts from "typescript";
import type { Step } from "../../models/index.js";
import {
  failure,
  reportHandlerNotFound,
  reportHandlerParameters,
  reportUnreadFunction,
  requiredBy,
  type Result,
  success,
} from "../problems/index.js";
import { canReadFile } from "../project/index.js";
import { findFunction, type FoundFunction, type FunctionNode } from "./find-function.js";
import { isPlainParameter } from "./is-plain-parameter.js";
import { readBody } from "./read-body.js";
import { readCondition } from "./read-condition.js";
import { readKnownList } from "./read-known-list.js";
import { type FunctionReader, readCalledFunction } from "./read-function.js";

export interface Handler {
  steps: Step[];
  /** The function, when it is not written in the route itself. */
  found: FoundFunction | undefined;
}

/** Reads what a handler does, from the request to its JSON response. */
export function readHandler(
  handler: ts.Expression,
  pathParameters: readonly string[],
  reader: FunctionReader,
): Result<Handler> {
  if (ts.isArrowFunction(handler) || ts.isFunctionExpression(handler)) {
    const steps = readSteps(handler, pathParameters, reader);
    return steps.ok ? success({ steps: steps.value, found: undefined }) : steps;
  }
  const found = findFunction(handler, reader.project);
  if (!found || isCreatedLater(found, handler)) return failure(reportHandlerNotFound(handler));
  const steps = canReadFile(found.node.getSourceFile(), reader.project)
    ? readSteps(found.node, pathParameters, reader)
    : failure(reportUnreadFunction(found.node));
  return steps.ok
    ? success({ steps: steps.value, found })
    : failure(requiredBy(steps.problem, handler));
}

/** `app.get("/a", get); const get = ...` stops the project at its start. */
function isCreatedLater({ statements }: FoundFunction, handler: ts.Expression): boolean {
  return statements.some(
    (statement) =>
      ts.isVariableStatement(statement) &&
      statement.getSourceFile() === handler.getSourceFile() &&
      statement.pos > handler.pos,
  );
}

function readSteps(
  owner: FunctionNode,
  pathParameters: readonly string[],
  reader: FunctionReader,
): Result<Step[]> {
  const { project } = reader;
  const names = findRequestAndResponse(owner, project.checker);
  if (!names) return failure(reportHandlerParameters(owner));
  return readBody({
    owner,
    ...names,
    hasBody: reader.hasBody,
    pathParameters,
    parameters: new Map(),
    kept: new Map(),
    project,
    readList: (name) => readKnownList(name, reader),
    readCondition,
    readFunction: (called, values) => readCalledFunction(called, values, reader),
  });
}

/** The first two parameters, when Express calls the function as a plain handler. */
function findRequestAndResponse(
  { parameters, asteriskToken }: FunctionNode,
  checker: ts.TypeChecker,
): { request: ts.Symbol; response: ts.Symbol } | undefined {
  // Calling a generator does not run its body, and Express skips a handler with four parameters.
  if (asteriskToken || parameters.length > 3 || !parameters.every(isPlainParameter)) return;
  const [request, response] = parameters.map(({ name }) => checker.getSymbolAtLocation(name));
  return request && response && { request, response };
}
