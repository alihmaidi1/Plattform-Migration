import ts from "typescript";
import { findParameterNames, type FunctionCall } from "../../models/index.js";
import type { AppCall } from "../express/index.js";
import { type FunctionReader, readMiddleware } from "../handlers/index.js";
import {
  failure,
  isHandlerNotFound,
  type Problem,
  reportMiddleware,
  reportMissingPathValue,
  type Result,
  success,
} from "../problems/index.js";
import { findDirectStatement } from "./find-direct-statement.js";
import { findMissingValue } from "./find-missing-value.js";
import { readPath } from "./read-path.js";

/** The functions of one `app.use(...)`. */
export interface FoundMiddleware {
  path: string;
  calls: FunctionCall[];
  call: ts.CallExpression;
  statement: ts.Statement;
}

/** Reads `app.use(check)` and `app.use("/admin", check)`, with one function or more. */
export function readAppUse(appCall: AppCall, reader: FunctionReader): Result<FoundMiddleware> {
  const { call } = appCall;
  const statement = findDirectStatement(appCall);
  const [first, ...others] = call.arguments;
  if (!statement || !first) return failure(reportMiddleware(call));
  const path = ts.isStringLiteralLike(first) ? readFolder(first) : "/";
  const functions = ts.isStringLiteralLike(first) ? others : [first, ...others];
  if (path === undefined || functions.length === 0) return failure(reportMiddleware(call));

  const calls: FunctionCall[] = [];
  for (const node of functions) {
    const middleware = readMiddleware(node, reader);
    if (!middleware.ok) return failure(describeProblem(middleware.problem, call));
    // Here, req.params is always empty.
    const missing = findMissingValue(middleware.value, []);
    if (missing !== undefined) {
      return failure(describeProblem(reportMissingPathValue(node, missing), call));
    }
    calls.push({ kind: "call", function: middleware.value, arguments: [] });
  }
  return success({ path, calls, call, statement });
}

/** A path without parameters and without a slash at its end. */
function readFolder(node: ts.StringLiteralLike): string | undefined {
  const path = readPath(node);
  if (!path.ok || findParameterNames(path.value).length > 0) return;
  return path.value.replace(/(.)\/$/, "$1");
}

/** The code of a problem says where it is, and the message what it is. */
function describeProblem(problem: Problem, call: ts.CallExpression): Problem {
  // Such as app.use(cors()).
  if (isHandlerNotFound(problem)) return reportMiddleware(call);
  return problem.code === "unsupported-request-body"
    ? problem
    : { ...problem, code: "unsupported-middleware" };
}
