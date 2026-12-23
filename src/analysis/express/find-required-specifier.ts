import ts from "typescript";

/** The `"./app"` in `require("./app")`, `import("./app")` and `import x = require("./app")`. */
export function findRequiredSpecifier(node: ts.Node): ts.Expression | undefined {
  if (ts.isExternalModuleReference(node)) return node.expression;
  const isLoader = ts.isCallExpression(node) && isModuleLoader(node.expression);
  return isLoader ? node.arguments[0] : undefined;
}

function isModuleLoader(callee: ts.Expression): boolean {
  return (
    callee.kind === ts.SyntaxKind.ImportKeyword ||
    (ts.isIdentifier(callee) && callee.text === "require")
  );
}
