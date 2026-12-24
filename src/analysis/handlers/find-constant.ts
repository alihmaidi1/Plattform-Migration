import ts from "typescript";
import { findSymbol } from "../express/index.js";
import type { FunctionScope } from "./function-scope.js";

type ConstantDeclaration = ts.VariableDeclaration | ts.BindingElement;

/** The declaration of a `const` of the function, when the name stands for one. */
export function findConstant(
  name: ts.Expression,
  { owner, project }: FunctionScope,
): ConstantDeclaration | undefined {
  if (!ts.isIdentifier(name)) return;
  const declaration = findSymbol(name, project.checker)?.valueDeclaration;
  if (!declaration) return;
  if (!ts.isVariableDeclaration(declaration) && !ts.isBindingElement(declaration)) return;
  // const a = a; is a mistake that would never end here.
  if (declaration.end > name.getStart() || !isConst(declaration)) return;
  return ts.findAncestor(declaration, ts.isFunctionLike) === owner ? declaration : undefined;
}

/** The value of `const name = value`. */
export function findConstantValue(
  name: ts.Expression,
  scope: FunctionScope,
): ts.Expression | undefined {
  const constant = findConstant(name, scope);
  return constant && ts.isVariableDeclaration(constant) ? constant.initializer : undefined;
}

export function isConst(declaration: ts.VariableDeclaration | ts.BindingElement): boolean {
  const list = ts.findAncestor(declaration, ts.isVariableDeclarationList);
  return list !== undefined && (list.flags & ts.NodeFlags.Const) !== 0;
}
