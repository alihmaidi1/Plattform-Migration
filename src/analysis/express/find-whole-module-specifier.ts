import ts from "typescript";
import { findRequiredSpecifier } from "./find-required-specifier.js";

/**
 * The `"./app"` of code that gets a whole module as one value, such as `require("./app")` or
 * `import * as x from "./app"`. A named import is not included, because its symbol is followed.
 */
export function findWholeModuleSpecifier(node: ts.Node): ts.Expression | undefined {
  if (ts.isImportDeclaration(node)) {
    return hasNamespaceImport(node) ? node.moduleSpecifier : undefined;
  }
  if (ts.isExportDeclaration(node)) {
    return hasNamespaceExport(node) ? node.moduleSpecifier : undefined;
  }
  const required = findRequiredSpecifier(node);
  return required && !isDiscarded(node) && !isTypeImport(node) ? required : undefined;
}

function hasNamespaceImport({ importClause }: ts.ImportDeclaration): boolean {
  const bindings = importClause?.namedBindings;
  if (!bindings || !ts.isNamespaceImport(bindings)) return false;
  return importClause.phaseModifier !== ts.SyntaxKind.TypeKeyword;
}

function hasNamespaceExport({ exportClause, isTypeOnly }: ts.ExportDeclaration): boolean {
  return exportClause !== undefined && ts.isNamespaceExport(exportClause) && !isTypeOnly;
}

/** True for `require("./app");` alone, which runs the file but gets nothing from it. */
function isDiscarded({ parent }: ts.Node): boolean {
  return ts.isExpressionStatement(ts.isAwaitExpression(parent) ? parent.parent : parent);
}

/** True for the right side of `import type x = require("./app")`. */
function isTypeImport({ parent }: ts.Node): boolean {
  return ts.isImportEqualsDeclaration(parent) && parent.isTypeOnly;
}
