import ts from "typescript";
import type { SourceProject } from "../project/index.js";
import { findTopLevelSymbol, unwrap } from "../syntax/index.js";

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
  const symbol = findTopLevelSymbol(unwrap(expression), checker);
  const found = symbol && (findDeclared(symbol) ?? findAssigned(symbol.valueDeclaration));
  if (!found || found.statements.some(({ parent }) => !ts.isSourceFile(parent))) return;
  // A package may hold TypeScript files too.
  return files.includes(found.node.getSourceFile()) ? found : undefined;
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
