import ts from "typescript";
import { findRequiredSpecifier, findSymbol, isImportName, isInType } from "../express/index.js";
import { findModule, findNodes, type SourceProject } from "../project/index.js";
import { followAlias } from "../syntax/index.js";

/**
 * Finds code that uses the whole module of a list, such as `seed(db)` or `const { students } = db`
 * after `import * as db from "./data"`. It may reach the list without using its name.
 */
export function findModuleUses(list: ts.Symbol, project: SourceProject): ts.Node[] {
  return project.files
    .flatMap((file) => findNodes(file, (node) => gives(node, list, project)))
    .filter((node) => !isDiscarded(node));
}

function gives(node: ts.Node, list: ts.Symbol, project: SourceProject): boolean {
  const { checker } = project;
  if (ts.isIdentifier(node)) {
    if (isImportName(node) || isInType(node) || isMemberRead(node)) return false;
    return holds(followAlias(findSymbol(node, checker), checker), list, checker);
  }
  const specifier = findRequiredSpecifier(node);
  if (!specifier || !ts.isStringLiteralLike(specifier)) return false;
  return holds(findModule(specifier, project), list, checker);
}

/** True for a module that exports the list, or that exports such a module. */
function holds(
  symbol: ts.Symbol | undefined,
  list: ts.Symbol,
  checker: ts.TypeChecker,
  seen: ReadonlySet<ts.Symbol> = new Set(),
): boolean {
  if (!symbol || seen.has(symbol) || (symbol.flags & ts.SymbolFlags.ValueModule) === 0) {
    return false;
  }
  return checker.getExportsOfModule(symbol).some((member) => {
    const found = followAlias(member, checker);
    return found === list || holds(found, list, checker, new Set([...seen, symbol]));
  });
}

/** True for the `db` of `db.students`, where the name `students` says what is used. */
function isMemberRead(node: ts.Identifier): boolean {
  const { parent } = node;
  const isName = ts.isPropertyAccessExpression(parent) && parent.name === node;
  const whole = isName ? parent : node;
  return ts.isPropertyAccessExpression(whole.parent) && whole.parent.expression === whole;
}

/** True for a name that is only exported again, and for `require("./data");` alone. */
function isDiscarded({ parent }: ts.Node): boolean {
  if (ts.isExportSpecifier(parent) || ts.isNamespaceExport(parent)) return true;
  return ts.isExpressionStatement(ts.isAwaitExpression(parent) ? parent.parent : parent);
}
