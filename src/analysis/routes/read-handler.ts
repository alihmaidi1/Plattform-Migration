import ts from "typescript";
import type { RouteModel } from "../../models/index.js";
import {
  failure,
  reportHandlerBody,
  reportHandlerNotInline,
  type Result,
  success,
} from "../problems/index.js";
import { findResponseCall } from "./find-response-call.js";
import { readJson } from "./read-json.js";
import { readStatus } from "./read-status.js";

/** Reads a handler that only sends a static JSON response. */
export function readHandler(
  handler: ts.Expression,
  checker: ts.TypeChecker,
): Result<RouteModel["response"]> {
  if (!ts.isArrowFunction(handler) && !ts.isFunctionExpression(handler)) {
    return failure(reportHandlerNotInline(handler));
  }
  const call = findResponseCall(handler, checker);
  if (!call) return failure(reportHandlerBody(handler));

  const status = readStatus(call.status);
  if (!status.ok) return status;
  const body = readJson(call.body);
  if (!body.ok) return body;
  return success({ status: status.value, body: body.value });
}
