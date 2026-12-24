import type ts from "typescript";
import type { FunctionModel } from "../../models/index.js";
import { findCommentsAbove, findLostComments } from "../comments/index.js";
import { failure, requiredBy, type Result, success } from "../problems/index.js";
import { locate } from "../project/index.js";
import type { FunctionReader } from "./function-reader.js";
import { findRequestFunction, type RequestFunction } from "./find-request-function.js";
import { readRequestSteps } from "./read-request-steps.js";

/** Reads a function that answers a request with `res` or lets it go on with `next()`. */
export function readMiddleware(
  argument: ts.Expression,
  reader: FunctionReader,
): Result<FunctionModel> {
  const wanted = findRequestFunction(argument, reader.project);
  if (!wanted.ok) return wanted;
  const { node, found } = wanted.value;
  const result = reader.knownMiddleware.get(node) ?? readNewFunction(wanted.value, reader);
  reader.knownMiddleware.set(node, result);
  return result.ok || !found ? result : failure(requiredBy(result.problem, argument));
}

function readNewFunction(
  { node, found }: RequestFunction,
  reader: FunctionReader,
): Result<FunctionModel> {
  const steps = readRequestSteps(node, { pathParameters: "any", isLast: false }, reader);
  if (!steps.ok) return steps;
  const { root } = reader.project;
  const file = node.getSourceFile();
  // The comments of an inline function belong to the call around it.
  const statements = found?.statements ?? [];
  return success({
    // Only functions without a name stand in the calls, and those are all in the file of the app.
    name: found?.name ?? `middleware#${String(reader.knownMiddleware.size + 1)}`,
    parameters: [],
    steps: steps.value,
    result: [],
    mayAnswer: true,
    source: locate(file, node.getStart(), root),
    comments: statements.flatMap(findCommentsAbove),
    lostComments: statements
      .flatMap((statement) => findLostComments(statement, statement))
      .map((position) => locate(file, position, root)),
  });
}
