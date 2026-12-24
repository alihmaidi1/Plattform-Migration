import ts from "typescript";
import { followAlias } from "./follow-alias.js";

/** The symbol that a name such as `getStudent` or `students.getOne` stands for, through every import. */
export function findTopLevelSymbol(
  node: ts.Expression,
  checker: ts.TypeChecker,
): ts.Symbol | undefined {
  if (ts.isIdentifier(node)) return followAlias(findNameSymbol(node, checker), checker);
  if (!ts.isPropertyAccessExpression(node) || !ts.isIdentifier(node.expression)) return;
  // For `const service: typeof rules = { ...rules, f: other }`, the compiler gives the `f` of the
  // module for service.f. Only the module itself always holds it.
  const module = followAlias(findNameSymbol(node.expression, checker), checker);
  const isModule = module?.valueDeclaration && ts.isSourceFile(module.valueDeclaration);
  return isModule ? followAlias(checker.getSymbolAtLocation(node.name), checker) : undefined;
}

/** In `{ name }`, the compiler gives the property instead of the value. */
function findNameSymbol(node: ts.Identifier, checker: ts.TypeChecker): ts.Symbol | undefined {
  return ts.isShorthandPropertyAssignment(node.parent)
    ? checker.getShorthandAssignmentValueSymbol(node.parent)
    : checker.getSymbolAtLocation(node);
}
