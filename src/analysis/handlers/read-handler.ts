import type ts from "typescript";
import type { Step } from "../../models/index.js";
import { failure, requiredBy, type Result, success } from "../problems/index.js";
import type { FoundFunction, FunctionNode } from "./find-function.js";
import { findRequestFunction } from "./find-request-function.js";
import type { FunctionReader } from "./function-reader.js";
import { readRequestSteps } from "./read-request-steps.js";

export interface Handler {
  steps: Step[];
  node: FunctionNode;
  /** The function, when it is not written in the route itself. */
  found: FoundFunction | undefined;
}

/** Reads what a handler does, from the request to its JSON response. */
export function readHandler(
  handler: ts.Expression,
  pathParameters: readonly string[],
  reader: FunctionReader,
): Result<Handler> {
  const wanted = findRequestFunction(handler, reader.project);
  if (!wanted.ok) return wanted;
  const { node, found } = wanted.value;
  const steps = readRequestSteps(node, { pathParameters, isLast: true }, reader);
  if (steps.ok) return success({ steps: steps.value, node, found });
  return found ? failure(requiredBy(steps.problem, handler)) : steps;
}
