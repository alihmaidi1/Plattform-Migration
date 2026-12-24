import ts from "typescript";
import {
  findAppCall,
  findSymbol,
  isHarmlessCall,
  isImportName,
  isInType,
} from "../express/index.js";
import { findNodes, type SourceProject } from "../project/index.js";
import { findSumParts, followAlias } from "../syntax/index.js";
import { findModuleUses } from "./find-module-uses.js";

/**
 * Finds code that uses the list or counter but that no route runs, such as `seed(students)` at the top level or
 * a timer. It may change the list before or between the requests.
 */
export function findUseOutsideRoutes(
  name: ts.Identifier,
  project: SourceProject,
): ts.Node | undefined {
  const list = project.checker.getSymbolAtLocation(name);
  if (!list) return name;
  const modules = findModuleUses(list, project);
  const seen = new Set<ts.Symbol>();
  const waiting = [list];
  for (const symbol of waiting) {
    if (seen.has(symbol)) continue;
    seen.add(symbol);
    const uses = findUses(symbol, project);
    for (const use of symbol === list ? [...uses, ...modules] : uses) {
      const place = findPlace(use, project.checker);
      if (place === "outside") return use;
      // Whoever uses the function around this code uses the list as well.
      if (place !== "route") waiting.push(place);
    }
  }
  return undefined;
}

function findUses(symbol: ts.Symbol, { files, checker }: SourceProject): ts.Identifier[] {
  return files
    .flatMap((file) => findNodes(file, ts.isIdentifier))
    .filter(ts.isIdentifier)
    .filter((node) => followAlias(findSymbol(node, checker), checker) === symbol)
    .filter((node) => !isImportName(node) && !isInType(node) && !isDeclared(node))
    .filter((node) => !isLengthRead(node));
}

/** True for `students.length + 1`, which only reads. Any other code may change the list. */
function isLengthRead({ parent }: ts.Identifier): boolean {
  if (!ts.isPropertyAccessExpression(parent) || parent.name.text !== "length") return false;
  return findSumParts(parent.parent) !== undefined;
}

/** True for a name that only declares or exports something. */
function isDeclared(node: ts.Identifier): boolean {
  const { parent } = node;
  if (ts.isExportSpecifier(parent) || ts.isExportAssignment(parent)) return true;
  if (ts.isImportSpecifier(parent) || ts.isImportClause(parent)) return true;
  return (
    (ts.isVariableDeclaration(parent) || ts.isFunctionDeclaration(parent)) && parent.name === node
  );
}

/** Where code runs: in a route, outside of all routes, or whenever a named function is called. */
function findPlace(use: ts.Node, checker: ts.TypeChecker): "route" | "outside" | ts.Symbol {
  let inner = use;
  for (let node = use.parent; !ts.isSourceFile(node); node = node.parent) {
    const name = ts.isFunctionLike(node) ? findFunctionName(node) : undefined;
    if (name) return checker.getSymbolAtLocation(name) ?? "outside";
    const appCall = findAppCall(node, checker);
    if (appCall && !isHarmlessCall(appCall)) return isHandler(inner, use) ? "route" : "outside";
    inner = node;
  }
  return "outside";
}

/** False for `create(students)` in `app.get("/a", create(students))`, which runs at the start. */
function isHandler(argument: ts.Node, use: ts.Node): boolean {
  return argument === use || ts.isFunctionLike(argument);
}

/** The name of `function f() {}` and `const f = () => {}` at the top level. */
function findFunctionName(node: ts.SignatureDeclaration): ts.Node | undefined {
  if (ts.isFunctionDeclaration(node)) return node.name;
  const { parent } = node;
  const isAssigned = ts.isVariableDeclaration(parent) && parent.initializer === node;
  return isAssigned && ts.isIdentifier(parent.name) ? parent.name : undefined;
}
