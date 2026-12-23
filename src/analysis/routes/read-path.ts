import ts from "typescript";
import {
  failure,
  reportPathNotLiteral,
  reportPathPattern,
  type Result,
  success,
} from "../problems/index.js";

// Segments of plain URL text. Express versions differ in which other characters are patterns.
const STATIC_PATH = /^\/(?:[\w.~-]+(?:\/[\w.~-]+)*\/?)?$/;

export function readPath(node: ts.Expression): Result<string> {
  if (!ts.isStringLiteralLike(node)) return failure(reportPathNotLiteral(node));
  if (!STATIC_PATH.test(node.text)) return failure(reportPathPattern(node));
  return success(node.text);
}
