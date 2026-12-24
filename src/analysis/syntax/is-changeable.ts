import ts from "typescript";

/** True for a name that can get another value here. One that is imported or a `const` cannot. */
export function isChangeable(name: ts.Expression, checker: ts.TypeChecker): boolean {
  if (!ts.isIdentifier(name)) return false;
  const declaration = checker.getSymbolAtLocation(name)?.valueDeclaration;
  if (!declaration || !ts.isVariableDeclaration(declaration)) return false;
  return (ts.getCombinedNodeFlags(declaration) & ts.NodeFlags.Const) === 0;
}
