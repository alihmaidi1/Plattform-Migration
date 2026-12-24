import ts from "typescript";
import type { Conversion } from "../../models/index.js";
import { isGlobal, unwrap } from "../syntax/index.js";

/** The code that `Number(text)`, `+text` or `parseInt(text, 10)` turns into a number. */
export function findConversion(
  node: ts.Expression,
  checker: ts.TypeChecker,
): { from: ts.Expression; reads: Conversion["reads"] } | undefined {
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.PlusToken) {
    return { from: node.operand, reads: "whole" };
  }
  if (!ts.isCallExpression(node) || node.questionDotToken) return;
  const [from, radix, extra] = node.arguments;
  if (!from || ts.isSpreadElement(from) || extra) return;
  if (!radix && isGlobal(node.expression, "Number", checker)) return { from, reads: "whole" };
  const isDecimal = radix !== undefined && isTen(unwrap(radix));
  return isDecimal && isParseInt(node.expression, checker) ? { from, reads: "start" } : undefined;
}

function isTen(node: ts.Expression): boolean {
  return ts.isNumericLiteral(node) && node.text === "10";
}

function isParseInt(node: ts.Expression, checker: ts.TypeChecker): boolean {
  if (!ts.isPropertyAccessExpression(node)) return isGlobal(node, "parseInt", checker);
  return node.name.text === "parseInt" && isGlobal(node.expression, "Number", checker);
}
