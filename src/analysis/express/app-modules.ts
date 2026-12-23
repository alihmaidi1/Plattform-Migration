import ts from "typescript";
import { findAppDeclaration } from "./find-app-declaration.js";
import { findSymbol } from "./find-symbol.js";
import { isImportName } from "./identifier-position.js";

/** True when a module exports the app, under any name or with `export =`. */
export function exportsApp(module: ts.Symbol, checker: ts.TypeChecker): boolean {
  // getExportsOfModule leaves out `export =`.
  const assigned = module.exports?.get(ts.InternalSymbolName.ExportEquals);
  const named = checker.getExportsOfModule(module);
  return [...named, ...(assigned ? [assigned] : [])].some(
    (symbol) => findAppDeclaration(symbol, checker) !== undefined,
  );
}

/** True for the `app` in `import { app } from "./app"`. */
export function importsApp(node: ts.Node, checker: ts.TypeChecker): boolean {
  if (!ts.isIdentifier(node) || !isImportName(node)) return false;
  const symbol = findSymbol(node, checker);
  return symbol !== undefined && findAppDeclaration(symbol, checker) !== undefined;
}
