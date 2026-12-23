import ts from "typescript";
import { findRequiredSpecifier } from "../express/index.js";
import { findNodes } from "../project/index.js";

/** True for `require(name)` and `import(name)`, whose file is known only when the program runs. */
export function hasComputedImport(file: ts.SourceFile): boolean {
  const [computed] = findNodes(file, (node) => {
    const specifier = findRequiredSpecifier(node);
    return specifier !== undefined && !ts.isStringLiteralLike(specifier);
  });
  return computed !== undefined;
}
