import ts from "typescript";
import { findSymbol } from "../express/index.js";
import type { HandlerScope } from "./handler-scope.js";

type ConstantDeclaration = ts.VariableDeclaration | ts.BindingElement;

/** The declaration of a `const` of the handler, when the name stands for one. */
export function findConstant(
  name: ts.Expression,
  { handler, checker }: HandlerScope,
): ConstantDeclaration | undefined {
  if (!ts.isIdentifier(name)) return;
  const declaration = findSymbol(name, checker)?.valueDeclaration;
  if (!declaration) return;
  if (!ts.isVariableDeclaration(declaration) && !ts.isBindingElement(declaration)) return;
  // const a = a; is a mistake that would never end here.
  if (declaration.end > name.getStart() || !isConst(declaration)) return;
  return ts.findAncestor(declaration, ts.isFunctionLike) === handler ? declaration : undefined;
}

/** The value of `const name = value`. */
export function findConstantValue(
  name: ts.Expression,
  scope: HandlerScope,
): ts.Expression | undefined {
  const constant = findConstant(name, scope);
  return constant && ts.isVariableDeclaration(constant) ? constant.initializer : undefined;
}

export function isConst(declaration: ts.VariableDeclaration | ts.BindingElement): boolean {
  const list = ts.findAncestor(declaration, ts.isVariableDeclarationList);
  return list !== undefined && (list.flags & ts.NodeFlags.Const) !== 0;
}
