import ts from "typescript";
import { findRequiredSpecifier } from "../express/index.js";
import { findNodes } from "../project/index.js";

/** The `"./app"` of every import, export and require in a file that loads another when it runs. */
export function findImports(file: ts.SourceFile): ts.StringLiteralLike[] {
  return findNodes(file, (node) => findImport(node) !== undefined).flatMap(
    (node) => findImport(node) ?? [],
  );
}

/** True for `require(name)` and `import(name)`, whose file is known only when the program runs. */
export function hasComputedImport(file: ts.SourceFile): boolean {
  const [computed] = findNodes(file, (node) => {
    const specifier = findRequiredSpecifier(node);
    return specifier !== undefined && !ts.isStringLiteralLike(specifier);
  });
  return computed !== undefined;
}

function findImport(node: ts.Node): ts.StringLiteralLike | undefined {
  // A source file has no parent, and it is not an import itself.
  if (ts.isSourceFile(node) || isTypeOnly(node)) return;
  const specifier =
    ts.isImportDeclaration(node) || ts.isExportDeclaration(node)
      ? node.moduleSpecifier
      : findRequiredSpecifier(node);
  return specifier && ts.isStringLiteralLike(specifier) ? specifier : undefined;
}

/** True for `import type`, `export type` and the right side of `import type x = require()`. */
function isTypeOnly(node: ts.Node): boolean {
  if (ts.isImportDeclaration(node)) {
    return node.importClause?.phaseModifier === ts.SyntaxKind.TypeKeyword;
  }
  if (ts.isExportDeclaration(node)) return node.isTypeOnly;
  return ts.isImportEqualsDeclaration(node.parent) && node.parent.isTypeOnly;
}
