import ts from "typescript";
import { findNodes } from "../project/index.js";
import type { FunctionScope } from "./function-scope.js";

/** The name under which a `keep` step stores the value of `const name = call()`. */
export function nameKeptValue(
  { name }: ts.VariableDeclaration | ts.BindingElement | ts.ParameterDeclaration,
  { owner }: Pick<FunctionScope, "owner">,
): string {
  const text = name.getText();
  const sameNames = findNodes(owner, (node) => isNamed(node) && node.name.getText() === text);
  // Two blocks can use the same name for different values. No name of the source has a #.
  const index = sameNames.findIndex((node) => isNamed(node) && node.name === name);
  return index <= 0 ? text : `${text}#${String(index + 1)}`;
}

function isNamed(
  node: ts.Node,
): node is ts.VariableDeclaration | ts.BindingElement | ts.ParameterDeclaration {
  return ts.isVariableDeclaration(node) || ts.isBindingElement(node) || ts.isParameter(node);
}
