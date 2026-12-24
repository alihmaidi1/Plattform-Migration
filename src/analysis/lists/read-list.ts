import ts from "typescript";
import { identifyDeclaration, type JsonValue, type ListModel } from "../../models/index.js";
import { findCommentsAbove, findLostComments } from "../comments/index.js";
import {
  failure,
  reportListItem,
  reportListUse,
  reportUnclearList,
  type Result,
  success,
} from "../problems/index.js";
import { locate, type SourceProject } from "../project/index.js";
import { unwrap } from "../syntax/index.js";
import { findUseOutsideRoutes } from "./find-use-outside-routes.js";
import type { ListDeclaration } from "./find-list-declaration.js";
import { findFields, type ListWrites } from "./list-writes.js";
import { readRecord } from "./read-literal.js";

/** Reads a list with the records that it holds at the start of the project. */
export function readList(
  declaration: ListDeclaration,
  project: SourceProject,
  writes: ListWrites,
): Result<ListModel> {
  const items = readItems(declaration);
  if (!items.ok) return items;
  const { node, name, statement } = declaration;
  const use = findUseOutsideRoutes(name, project);
  if (use) return failure(reportListUse(use));
  const file = node.getSourceFile();
  const owner = { name: name.text, source: locate(file, node.getStart(), project.root) };
  const fields = findFields(items.value, writes.get(identifyDeclaration(owner)));
  if (fields.some(({ can }) => can.includes("missing") && can.includes("null"))) {
    return failure(reportUnclearList(node));
  }
  return success({
    ...owner,
    itemName: findItemName(node.type),
    fields,
    items: items.value,
    comments: findCommentsAbove(statement),
    lostComments: findLostComments(statement, statement).map((position) =>
      locate(file, position, project.root),
    ),
  });
}

function readItems({ literal }: ListDeclaration): Result<Record<string, JsonValue>[]> {
  const items: Record<string, JsonValue>[] = [];
  for (const element of literal.elements) {
    const node = unwrap(element);
    const item = ts.isObjectLiteralExpression(node) ? readRecord(node) : undefined;
    if (!item) return failure(reportListItem(element));
    items.push(item);
  }
  return success(items);
}

/** The `Student` of `Student[]` and `Array<Student>`. */
function findItemName(type: ts.TypeNode | undefined): string | undefined {
  if (!type) return;
  const isList = ts.isTypeReferenceNode(type) && type.typeName.getText() === "Array";
  const item = ts.isArrayTypeNode(type) ? type.elementType : isList && type.typeArguments?.[0];
  if (!item || !ts.isTypeReferenceNode(item)) return;
  return ts.isIdentifier(item.typeName) ? item.typeName.text : undefined;
}
