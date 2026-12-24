import ts from "typescript";
import type { Step } from "../../models/index.js";
import { type Result, success } from "../problems/index.js";
import { unwrap } from "../syntax/index.js";
import { findFunction } from "./find-function.js";
import type { FunctionScope } from "./function-scope.js";
import { type ArgumentReader, getsResponse, readCallOf } from "./read-call.js";
import { readValue } from "./read-value.js";

/** Reads `sendNotFound(res)`. Nothing for a call that does not give `res` to a function. */
export function readAnswerCall(
  expression: ts.Expression,
  scope: FunctionScope,
): Result<Step> | undefined {
  const node = unwrap(expression);
  if (!ts.isCallExpression(node) || !getsResponse(node, scope)) return;
  const found = findFunction(node.expression, scope.project);
  if (!found) return;
  const call = readCallOf(found, node, scope, readAnyArgument);
  return call.ok ? success({ kind: "answer", call: call.value }) : call;
}

/** Reads also a text with values in it, a list and an object, such as `{ id }`. */
function readAnyArgument(
  argument: ts.Expression,
  scope: FunctionScope,
): ReturnType<ArgumentReader> {
  const value = readValue(argument, scope);
  if (value.ok) return value;
  const { cause, code } = value.problem;
  // Any other problem says more than that the argument is not supported.
  return code === "unsupported-response-body" && !cause ? undefined : value;
}
