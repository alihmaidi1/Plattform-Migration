import ts from "typescript";

/** True for any name imported from "express", such as `express`, `Router` or `Request`. */
export function isExpressImport(symbol: ts.Symbol): boolean {
  const declaration = symbol.declarations?.[0];
  const statement = declaration && ts.findAncestor(declaration, ts.isImportDeclaration);
  return statement !== undefined && isExpressSpecifier(statement.moduleSpecifier);
}

/** True for the `express` in `import express from "express"`, not for `{ Router }` or `* as`. */
export function isExpressDefaultImport(symbol: ts.Symbol): boolean {
  const declaration = symbol.declarations?.[0];
  return declaration !== undefined && ts.isImportClause(declaration) && isExpressImport(symbol);
}

function isExpressSpecifier(node: ts.Node | undefined): boolean {
  return node !== undefined && ts.isStringLiteralLike(node) && node.text === "express";
}

/** True for any statement or call that loads Express, supported or not. */
export function loadsExpress(node: ts.Node): boolean {
  const isImport = ts.isImportDeclaration(node) && isExpressSpecifier(node.moduleSpecifier);
  return isImport || loadsExpressIndirectly(node);
}

/** True for `require("express")`, `import("express")`, `import x = require("express")` and re-exports. */
export function loadsExpressIndirectly(node: ts.Node): boolean {
  if (ts.isExternalModuleReference(node)) return isExpressSpecifier(node.expression);
  if (ts.isExportDeclaration(node)) {
    return !node.isTypeOnly && isExpressSpecifier(node.moduleSpecifier);
  }
  return (
    ts.isCallExpression(node) &&
    isModuleLoader(node.expression) &&
    isExpressSpecifier(node.arguments[0])
  );
}

function isModuleLoader(callee: ts.Expression): boolean {
  return (
    callee.kind === ts.SyntaxKind.ImportKeyword ||
    (ts.isIdentifier(callee) && callee.text === "require")
  );
}
