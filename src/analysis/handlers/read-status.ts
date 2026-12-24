import type ts from "typescript";
import { failure, reportResponseStatus, type Result, success } from "../problems/index.js";
import type { FunctionScope } from "./function-scope.js";
import { readValue } from "./read-value.js";

const DEFAULT_STATUS = 200;
const LOWEST = 200;
const HIGHEST = 599;
/** Express sends no body with these, whatever the handler passes to json(). */
const STATUSES_WITHOUT_BODY = [204, 205, 304];

export function readStatus(node: ts.Expression | undefined, scope: FunctionScope): Result<number> {
  if (!node) return success(DEFAULT_STATUS);
  const value = readValue(node, scope);
  const status = value.ok && value.value.kind === "literal" ? value.value.value : undefined;
  return typeof status === "number" && allowsBody(status)
    ? success(status)
    : failure(reportResponseStatus(node, LOWEST, HIGHEST));
}

function allowsBody(status: number): boolean {
  const isInRange = Number.isInteger(status) && status >= LOWEST && status <= HIGHEST;
  return isInRange && !STATUSES_WITHOUT_BODY.includes(status);
}
