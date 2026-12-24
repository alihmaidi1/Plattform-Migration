import type ts from "typescript";
import type { Step } from "../../models/index.js";
import { failure, reportHandlerParameters, type Result } from "../problems/index.js";
import { createProjectScope } from "./create-project-scope.js";
import type { FunctionNode } from "./find-function.js";
import type { FunctionReader } from "./function-reader.js";
import type { FunctionScope } from "./function-scope.js";
import { isPlainParameter } from "./is-plain-parameter.js";
import { readBody } from "./read-body.js";
import { readCalledFunction } from "./read-function.js";

interface RequestPlace {
  pathParameters: FunctionScope["pathParameters"];
  /** True for the handler of a route. Its `next` would go on to other routes. */
  isLast: boolean;
}

/** Reads the steps of a function that Express calls with a request and a response. */
export function readRequestSteps(
  owner: FunctionNode,
  { pathParameters, isLast }: RequestPlace,
  reader: FunctionReader,
): Result<Step[]> {
  const names = findRequestNames(owner, reader.project.checker);
  if (!names) return failure(reportHandlerParameters(owner));
  return readBody({
    owner,
    ...names,
    next: isLast ? undefined : names.next,
    pathParameters,
    parameters: new Map(),
    ...createProjectScope(reader),
    readFunction: (called, values) => readCalledFunction(called, values, reader),
  });
}

/** The parameters, when Express calls the function for a request and not for an error. */
function findRequestNames(
  { parameters, asteriskToken }: FunctionNode,
  checker: ts.TypeChecker,
): { request: ts.Symbol; response: ts.Symbol; next: ts.Symbol | undefined } | undefined {
  // Calling a generator does not run its body, and Express skips a handler with four parameters.
  if (asteriskToken || parameters.length > 3 || !parameters.every(isPlainParameter)) return;
  const [request, response, next] = parameters.map(({ name }) => checker.getSymbolAtLocation(name));
  return request && response && { request, response, next };
}
