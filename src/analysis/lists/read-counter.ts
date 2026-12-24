import ts from "typescript";
import type { CounterModel } from "../../models/index.js";
import { findCommentsAbove, findLostComments } from "../comments/index.js";
import {
  failure,
  reportCounterUse,
  reportListUse,
  type Result,
  success,
} from "../problems/index.js";
import { locate, type SourceProject } from "../project/index.js";
import { findPlainLiteral, findSumParts, findTopLevelSymbol, unwrap } from "../syntax/index.js";
import { findListDeclaration } from "./find-list-declaration.js";
import { findUseOutsideRoutes } from "./find-use-outside-routes.js";

/**
 * Follows a name such as `nextId` to `let nextId = 4` or `let nextId = students.length + 1` at the
 * top level. Nothing for any other name.
 */
export function readCounter(
  expression: ts.Expression,
  project: SourceProject,
): Result<CounterModel> | undefined {
  const node = findTopLevelSymbol(expression, project.checker)?.valueDeclaration;
  if (!node || !project.files.includes(node.getSourceFile())) return;
  if (!ts.isVariableDeclaration(node) || !ts.isIdentifier(node.name) || !node.initializer) return;
  const statement = node.parent.parent;
  const isTopLevel = ts.isVariableStatement(statement) && ts.isSourceFile(statement.parent);
  const isLet = (node.parent.flags & ts.NodeFlags.Let) !== 0;
  const start = findStart(unwrap(node.initializer), project);
  if (!isTopLevel || !isLet || !start) return;
  const use = findUseOutsideRoutes(node.name, project);
  if (use) return failure(reportCounterUse(use));
  if (!start.ok) return start;
  const file = node.getSourceFile();
  return success({
    name: node.name.text,
    start: start.value,
    source: locate(file, node.getStart(), project.root),
    comments: findCommentsAbove(statement),
    lostComments: findLostComments(statement, statement).map((position) =>
      locate(file, position, project.root),
    ),
  });
}

function findStart(node: ts.Expression, project: SourceProject): Result<number> | undefined {
  const literal = findPlainLiteral(node);
  if (typeof literal === "number") return success(literal);
  const sum = findSumParts(node);
  const of = sum && unwrap(sum.of);
  if (!of || !ts.isPropertyAccessExpression(of) || of.name.text !== "length") return;
  const list = findListDeclaration(of.expression, project);
  if (!list || list.literal.elements.some(ts.isSpreadElement)) return;
  // The length would be another one when code changes the list before the first request.
  const use = findUseOutsideRoutes(list.name, project);
  return use ? failure(reportListUse(use)) : success(list.literal.elements.length + sum.add);
}
