import ts from "typescript";

/** Follows an identifier to the symbol it refers to. An import is not followed further. */
export function findSymbol(
  identifier: ts.Identifier,
  checker: ts.TypeChecker,
): ts.Symbol | undefined {
  const parent = identifier.parent;
  if (ts.isShorthandPropertyAssignment(parent)) {
    return checker.getShorthandAssignmentValueSymbol(parent);
  }
  if (ts.isExportSpecifier(parent)) return checker.getExportSpecifierLocalTargetSymbol(parent);
  return checker.getSymbolAtLocation(identifier);
}

/** True for any name imported from "express", such as `express`, `Router` or `Request`. */
export function isExpressImport(symbol: ts.Symbol): boolean {
  const declaration = symbol.declarations?.[0];
  const statement = declaration && ts.findAncestor(declaration, ts.isImportDeclaration);
  return statement !== undefined && isExpressSpecifier(statement.moduleSpecifier);
}

export function isExpressSpecifier(node: ts.Node | undefined): boolean {
  return node !== undefined && ts.isStringLiteralLike(node) && node.text === "express";
}

/** The `const app = express()` that a symbol refers to, also through an import. */
export function findAppDeclaration(
  symbol: ts.Symbol,
  checker: ts.TypeChecker,
): ts.VariableDeclaration | undefined {
  // getAliasedSymbol throws for a symbol that is not an alias.
  const isAlias = (symbol.flags & ts.SymbolFlags.Alias) !== 0;
  const target = isAlias ? checker.getAliasedSymbol(symbol) : symbol;
  const declaration = target.valueDeclaration;
  return declaration && ts.isVariableDeclaration(declaration) && createsApp(declaration, checker)
    ? declaration
    : undefined;
}

function createsApp(declaration: ts.VariableDeclaration, checker: ts.TypeChecker): boolean {
  if (!(ts.getCombinedNodeFlags(declaration) & ts.NodeFlags.Const)) return false;
  const call = declaration.initializer;
  if (!call || !ts.isCallExpression(call) || !ts.isIdentifier(call.expression)) return false;
  const symbol = findSymbol(call.expression, checker);
  const imported = symbol?.declarations?.[0];
  return (
    symbol !== undefined &&
    imported !== undefined &&
    ts.isImportClause(imported) &&
    isExpressImport(symbol)
  );
}

/** Finds `require("express")`, `import("express")`, `import x = require("express")` and re-exports. */
export function loadsExpressIndirectly(node: ts.Node): boolean {
  if (ts.isExternalModuleReference(node)) return isExpressSpecifier(node.expression);
  if (ts.isExportDeclaration(node)) {
    return !node.isTypeOnly && isExpressSpecifier(node.moduleSpecifier);
  }
  if (!ts.isCallExpression(node)) return false;
  const callee = node.expression;
  const isLoader =
    callee.kind === ts.SyntaxKind.ImportKeyword ||
    (ts.isIdentifier(callee) && callee.text === "require");
  return isLoader && isExpressSpecifier(node.arguments[0]);
}
