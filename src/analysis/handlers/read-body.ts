import ts from "typescript";
import type { Step } from "../../models/index.js";
import { failure, reportHandlerWithoutAnswer, type Result, success } from "../problems/index.js";
import type { FunctionScope } from "./function-scope.js";
import { GIVES_NOTHING } from "./read-return.js";
import { readExpressionBody, readStatements } from "./read-statements.js";

/** Reads all steps of a function. Every way through them ends with a response or a result. */
export function readBody(scope: FunctionScope): Result<Step[]> {
  const { body } = scope.owner;
  if (!body) throw new Error("A function without a body was found");
  const flow = ts.isBlock(body)
    ? readStatements(body.statements, scope)
    : readExpressionBody(body, scope);
  if (!flow.ok) return flow;
  const { steps, ending } = flow.value;
  if (ending !== "open") return success(steps);
  return scope.response
    ? failure(reportHandlerWithoutAnswer(scope.owner))
    : success([...steps, GIVES_NOTHING]);
}
