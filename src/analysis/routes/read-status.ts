import type ts from "typescript";
import { failure, reportResponseStatus, type Result, success } from "../problems/index.js";
import { readJson } from "./read-json.js";

const DEFAULT_STATUS = 200;
/** Express sends no body with these, whatever the handler passes to json(). */
const STATUSES_WITHOUT_BODY = [204, 205, 304];

export function readStatus(node: ts.Expression | undefined): Result<number> {
  if (!node) return success(DEFAULT_STATUS);
  const status = readJson(node);
  return status.ok && typeof status.value === "number" && allowsBody(status.value)
    ? success(status.value)
    : failure(reportResponseStatus(node));
}

function allowsBody(status: number): boolean {
  const isInRange = Number.isInteger(status) && status >= 200 && status <= 599;
  return isInRange && !STATUSES_WITHOUT_BODY.includes(status);
}
