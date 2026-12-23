import ts from "typescript";
import { isExpressDefaultImport } from "./express-imports.js";
import { findSymbol } from "./find-symbol.js";

/** The `const app = express()` that a symbol refers to, also through an import. */
export function findAppDeclaration(
  symbol: ts.Symbol,
  checker: ts.TypeChecker,
): ts.VariableDeclaration | undefined {
  // getAliasedSymbol throws for a symbol that is not an alias.
  const isAlias = (symbol.flags & ts.SymbolFlags.Alias) !== 0;
  const target = isAlias ? checker.getAliasedSymbol(symbol) : symbol;
  const declaration = target.valueDeclaration;
  if (!declaration || !ts.isVariableDeclaration(declaration)) return;
  return isConst(declaration) && callsExpress(declaration.initializer, checker)
    ? declaration
    : undefined;
}

function isConst(declaration: ts.VariableDeclaration): boolean {
  return (ts.getCombinedNodeFlags(declaration) & ts.NodeFlags.Const) !== 0;
}

function callsExpress(node: ts.Expression | undefined, checker: ts.TypeChecker): boolean {
  if (!node || !ts.isCallExpression(node) || !ts.isIdentifier(node.expression)) return false;
  const symbol = findSymbol(node.expression, checker);
  return symbol !== undefined && isExpressDefaultImport(symbol);
}
