import ts from "typescript";

/** True for the `undefined` of JavaScript, not for a variable of that name. */
export function isUndefined(node: ts.Expression, checker: ts.TypeChecker): boolean {
  if (!ts.isIdentifier(node) || node.text !== "undefined") return false;
  return !checker.getSymbolAtLocation(node)?.declarations?.length;
}
