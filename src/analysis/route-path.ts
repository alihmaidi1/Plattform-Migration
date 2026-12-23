import ts from "typescript";
import { type Result, unsupported } from "./problem.js";

// Segments of plain URL text. Express versions differ in which other characters are patterns.
const STATIC_PATH = /^\/(?:[\w.~-]+(?:\/[\w.~-]+)*\/?)?$/;

export function readRoutePath(node: ts.Expression): Result<string> {
  if (!ts.isStringLiteralLike(node)) {
    return unsupported("unsupported-route-path", "The route path is not a string literal.", node);
  }
  if (!STATIC_PATH.test(node.text)) {
    return unsupported(
      "unsupported-route-path",
      "The route path has parameters, pattern characters or characters that are not plain URL text.",
      node,
    );
  }
  return { ok: true, value: node.text };
}

/** Express ignores case and a trailing slash, so paths with the same key match the same requests. */
export function routePathKey(path: string): string {
  return path.toLowerCase().replace(/\/$/, "");
}
