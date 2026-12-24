import ts from "typescript";
import { findSymbol } from "../express/index.js";
import type { SourceProject } from "../project/index.js";
import { unwrap } from "./unwrap.js";

export type FunctionNode = ts.ArrowFunction | ts.FunctionExpression | ts.FunctionDeclaration;

/** A function at the top level of a file of the project. */
export interface FoundFunction {
  /** `default` for an export without a name. */
  name: string;
  node: FunctionNode;
  /** The statement with the function, after its overloads. */
  statements: ts.Statement[];
}

/** Follows a name such as `getStudent` or `students.getOne` to its function, through every import. */
export function findFunction(
  expression: ts.Expression,
  { checker, files }: SourceProject,
): FoundFunction | undefined {
  const symbol = findTarget(unwrap(expression), checker);
  const found = symbol && (findDeclared(symbol) ?? findAssigned(symbol.valueDeclaration));
  if (!found || found.statements.some(({ parent }) => !ts.isSourceFile(parent))) return;
  // A package may hold TypeScript files too.
  return files.includes(found.node.getSourceFile()) ? found : undefined;
}

function findTarget(node: ts.Expression, checker: ts.TypeChecker): ts.Symbol | undefined {
  if (ts.isIdentifier(node)) return followAlias(findSymbol(node, checker), checker);
  if (!ts.isPropertyAccessExpression(node) || !ts.isIdentifier(node.expression)) return;
  // For `const service: typeof rules = { ...rules, f: other }`, the compiler gives the `f` of the
  // module for service.f. Only the module itself always holds it.
  const module = followAlias(findSymbol(node.expression, checker), checker);
  const isModule = module?.valueDeclaration && ts.isSourceFile(module.valueDeclaration);
  return isModule ? followAlias(checker.getSymbolAtLocation(node.name), checker) : undefined;
}

function followAlias(
  symbol: ts.Symbol | undefined,
  checker: ts.TypeChecker,
): ts.Symbol | undefined {
  // getAliasedSymbol throws for a symbol that is not an alias.
  const isAlias = symbol !== undefined && (symbol.flags & ts.SymbolFlags.Alias) !== 0;
  return isAlias ? checker.getAliasedSymbol(symbol) : symbol;
}

/** Finds `function name() {}`. Its overloads have no body. */
function findDeclared({ declarations = [] }: ts.Symbol): FoundFunction | undefined {
  const statements = declarations.filter(ts.isFunctionDeclaration);
  const [node, second] = statements.filter(({ body }) => body !== undefined);
  return node && !second ? { name: node.name?.text ?? "default", node, statements } : undefined;
}

/** Finds `const name = () => {}` and `export default () => {}`. */
function findAssigned(declaration: ts.Declaration | undefined): FoundFunction | undefined {
  if (!declaration) return;
  if (ts.isExportAssignment(declaration)) {
    const node = unwrap(declaration.expression);
    return isFunction(node) ? { name: "default", node, statements: [declaration] } : undefined;
  }
  if (!ts.isVariableDeclaration(declaration) || !ts.isIdentifier(declaration.name)) return;
  const { name, initializer, parent } = declaration;
  const node = initializer && unwrap(initializer);
  const isConst = (parent.flags & ts.NodeFlags.Const) !== 0;
  if (!node || !isFunction(node) || !isConst || !ts.isVariableStatement(parent.parent)) return;
  return { name: name.text, node, statements: [parent.parent] };
}

function isFunction(node: ts.Expression): node is ts.ArrowFunction | ts.FunctionExpression {
  return ts.isArrowFunction(node) || ts.isFunctionExpression(node);
}
