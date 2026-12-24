import type ts from "typescript";
import { isOnly, type NamedValue } from "../../models/index.js";
import { failure, reportResponseStatus, type Result, success } from "../problems/index.js";
import type { FunctionScope } from "./function-scope.js";
import { readValue } from "./read-value.js";

const DEFAULT_STATUS = 200;
const LOWEST = 200;
const HIGHEST = 599;
/** Express sends no body with these, whatever the handler passes to json(). */
const STATUSES_WITHOUT_BODY = [204, 205, 304];

export function readStatus(
  node: ts.Expression | undefined,
  scope: FunctionScope,
): Result<number | NamedValue> {
  if (!node) return success(DEFAULT_STATUS);
  const value = readValue(node, scope);
  const unsupported = failure(reportResponseStatus(node, LOWEST, HIGHEST));
  if (!value.ok) return unsupported;
  const status = value.value;
  if (status.kind === "literal") {
    return typeof status.value === "number" && allowsBody(status.value)
      ? success(status.value)
      : unsupported;
  }
  // A parameter works when each call gives it a number that would work here.
  if (status.kind !== "named" || !isOnly(status, "number")) return unsupported;
  return status.numbers?.every(allowsBody) ? success(status) : unsupported;
}

function allowsBody(status: number): boolean {
  const isInRange = Number.isInteger(status) && status >= LOWEST && status <= HIGHEST;
  return isInRange && !STATUSES_WITHOUT_BODY.includes(status);
}
