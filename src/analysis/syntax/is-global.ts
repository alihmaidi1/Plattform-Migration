import ts from "typescript";

/** True for a name of JavaScript itself, such as `Number`, not for a variable of that name. */
export function isGlobal(node: ts.Expression, name: string, checker: ts.TypeChecker): boolean {
  if (!ts.isIdentifier(node) || node.text !== name) return false;
  return !checker.getSymbolAtLocation(node)?.declarations?.length;
}
