import ts from "typescript";

/** True for the name that an import declares, such as `x` in `import x = require("./app")`. */
export function isImportName(identifier: ts.Identifier): boolean {
  const { parent } = identifier;
  return (
    ts.isImportClause(parent) ||
    ts.isImportSpecifier(parent) ||
    ts.isNamespaceImport(parent) ||
    (ts.isImportEqualsDeclaration(parent) && parent.name === identifier)
  );
}

/** True inside a type, also for the left part of `express.Request` and in `extends Request`. */
export function isInType(identifier: ts.Identifier): boolean {
  let name: ts.Node = identifier;
  while (ts.isQualifiedName(name.parent) || ts.isPropertyAccessExpression(name.parent)) {
    name = name.parent;
  }
  const { parent } = name;
  // A class that extends a value uses it when the program runs.
  if (ts.isExpressionWithTypeArguments(parent)) return ts.isPartOfTypeNode(parent);
  return ts.isTypeNode(parent);
}
