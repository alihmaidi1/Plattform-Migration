import ts from "typescript";
import { findParameterNames } from "../../models/index.js";
import {
  failure,
  reportPathNotLiteral,
  reportPathPattern,
  type Result,
  success,
} from "../problems/index.js";

// Segments of plain URL text or `:name`. Express versions differ in which other characters are
// patterns.
const SUPPORTED_PATH = /^\/(?:(?:[\w.~-]+|:[A-Za-z_]\w*)(?:\/(?:[\w.~-]+|:[A-Za-z_]\w*))*\/?)?$/;
const PARAMETER = /:(\w+)/g;

/** Reads a path. A parameter such as `:id` becomes `{id}`. */
export function readPath(node: ts.Expression): Result<string> {
  if (!ts.isStringLiteralLike(node)) return failure(reportPathNotLiteral(node));
  if (!SUPPORTED_PATH.test(node.text)) return failure(reportPathPattern(node));
  const path = node.text.replace(PARAMETER, "{$1}");
  const names = findParameterNames(path);
  // Only the last value of a repeated name would be left.
  return new Set(names).size === names.length ? success(path) : failure(reportPathPattern(node));
}
