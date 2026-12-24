import ts from "typescript";
import { findPlainLiteral } from "./find-plain-literal.js";
import { unwrap } from "./unwrap.js";

/** The parts of `value + 1`, `1 + value` and `value - 1`, where one part is a number in the code. */
export function findSumParts(node: ts.Node): { of: ts.Expression; add: number } | undefined {
  if (!ts.isBinaryExpression(node)) return;
  const { left, right, operatorToken } = node;
  const isMinus = operatorToken.kind === ts.SyntaxKind.MinusToken;
  if (!isMinus && operatorToken.kind !== ts.SyntaxKind.PlusToken) return;
  const [first, second] = [left, right].map((part) => findPlainLiteral(unwrap(part)));
  if (typeof second === "number") return { of: left, add: isMinus ? -second : second };
  return typeof first === "number" && !isMinus ? { of: right, add: first } : undefined;
}
