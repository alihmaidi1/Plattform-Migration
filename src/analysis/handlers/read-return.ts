import type ts from "typescript";
import type { Step } from "../../models/index.js";
import { failure, reportResult, type Result, success } from "../problems/index.js";
import { isUndefined } from "../syntax/index.js";
import type { FunctionScope } from "./function-scope.js";
import { readValue } from "./read-value.js";

/** Reads what a function gives back. Without a value, it gives back `undefined`. */
export function readReturn(result: ts.Expression | undefined, scope: FunctionScope): Result<Step> {
  if (!result || isUndefined(result, scope.project.checker)) return success(GIVES_NOTHING);
  const value = readValue(result, scope);
  if (value.ok) return success({ kind: "return", value: value.value });
  const { cause, code } = value.problem;
  // What is wrong in another function, or with the body, says more than the result.
  const isClear = cause !== undefined || code === "unsupported-request-body";
  return isClear ? value : failure(reportResult(value.problem));
}

export const GIVES_NOTHING: Step = { kind: "return", value: { kind: "nothing" } };
