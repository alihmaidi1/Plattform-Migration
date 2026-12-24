import ts from "typescript";

/** The symbol behind an import. Any other symbol is given back as it is. */
export function followAlias(
  symbol: ts.Symbol | undefined,
  checker: ts.TypeChecker,
): ts.Symbol | undefined {
  // getAliasedSymbol throws for a symbol that is not an alias.
  const isAlias = symbol !== undefined && (symbol.flags & ts.SymbolFlags.Alias) !== 0;
  return isAlias ? checker.getAliasedSymbol(symbol) : symbol;
}
