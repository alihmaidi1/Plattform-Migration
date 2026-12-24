import ts from "typescript";
import type { SourceProject } from "../project/index.js";
import { findTopLevelSymbol, unwrap } from "../syntax/index.js";

/** A list at the top level of a file, such as `const students = [...]`. */
export interface ListDeclaration {
  /** The declaration as a whole. */
  node: ts.VariableDeclaration;
  name: ts.Identifier;
  literal: ts.ArrayLiteralExpression;
  statement: ts.VariableStatement;
}

/** Follows a name such as `students` or `data.students` to its list, through every import. */
export function findListDeclaration(
  node: ts.Expression,
  { checker, files }: SourceProject,
): ListDeclaration | undefined {
  const declaration = findTopLevelSymbol(node, checker)?.valueDeclaration;
  if (!declaration || !files.includes(declaration.getSourceFile())) return;
  return ts.isVariableDeclaration(declaration) ? openDeclaration(declaration) : undefined;
}

function openDeclaration(node: ts.VariableDeclaration): ListDeclaration | undefined {
  const { name, initializer, type } = node;
  const statement = node.parent.parent;
  const isTopLevel = ts.isVariableStatement(statement) && ts.isSourceFile(statement.parent);
  if (!isTopLevel || !ts.isIdentifier(name) || !initializer) return;
  const literal = unwrap(initializer);
  if (!ts.isArrayLiteralExpression(literal)) return;
  const { elements } = literal;
  // Without items, only the type can say that this is a list of data.
  const holdsData = elements.length === 0 ? type !== undefined : elements.some(isRecord);
  return holdsData ? { node, name, literal, statement } : undefined;
}

/** A plain list of texts or numbers holds no data like that of a table. */
function isRecord(item: ts.Expression): boolean {
  return ts.isObjectLiteralExpression(unwrap(item));
}
