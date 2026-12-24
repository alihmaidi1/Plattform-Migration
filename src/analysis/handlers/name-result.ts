import ts from "typescript";
import { findNodes } from "../project/index.js";
import type { FunctionScope } from "./function-scope.js";

/** The name under which a `keep` step stores the result in `const name = call()`. */
export function nameResult(
  { name }: ts.VariableDeclaration,
  { owner }: Pick<FunctionScope, "owner">,
): string {
  const text = name.getText();
  const sameNames = findNodes(
    owner,
    (node) =>
      (ts.isVariableDeclaration(node) || ts.isParameter(node)) && node.name.getText() === text,
  );
  // Two blocks can use the same name for different values. No name of the source has a #.
  const index = sameNames.findIndex((node) => ts.isVariableDeclaration(node) && node.name === name);
  return index <= 0 ? text : `${text}#${String(index + 1)}`;
}
