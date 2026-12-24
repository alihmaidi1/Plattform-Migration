import ts from "typescript";
import {
  findLiteralKind,
  type JsonValue,
  type ListField,
  type ListModel,
  type ValueKind,
} from "../../models/index.js";
import { findCommentsAbove, findLostComments } from "../comments/index.js";
import {
  failure,
  reportEmptyList,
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
import { readRecord } from "./read-literal.js";

/** Reads a list with the records that it holds at the start of the project. */
export function readList(declaration: ListDeclaration, project: SourceProject): Result<ListModel> {
  const items = readItems(declaration);
  if (!items.ok) return items;
  const use = findUseOutsideRoutes(declaration, project);
  if (use) return failure(reportListUse(use));
  const fields = findFields(items.value);
  if (fields.some(({ can }) => can.includes("missing") && can.includes("null"))) {
    return failure(reportUnclearList(declaration.node));
  }
  const { node, name, statement } = declaration;
  const file = node.getSourceFile();
  return success({
    name: name.text,
    itemName: findItemName(node.type),
    fields,
    items: items.value,
    source: locate(file, node.getStart(), project.root),
    comments: findCommentsAbove(statement),
    lostComments: findLostComments(statement, statement).map((position) =>
      locate(file, position, project.root),
    ),
  });
}

function readItems({ node: list, literal }: ListDeclaration): Result<Record<string, JsonValue>[]> {
  const items: Record<string, JsonValue>[] = [];
  for (const element of literal.elements) {
    const node = unwrap(element);
    const item = ts.isObjectLiteralExpression(node) ? readRecord(node) : undefined;
    if (!item) return failure(reportListItem(element));
    items.push(item);
  }
  return items.length === 0 ? failure(reportEmptyList(list)) : success(items);
}

/** Every field that some item has, with everything that it can be. */
function findFields(items: readonly Record<string, JsonValue>[]): ListField[] {
  const names = new Set(items.flatMap(Object.keys));
  return [...names].map((name) => {
    const kinds = items.map((item): ValueKind =>
      Object.hasOwn(item, name) ? findLiteralKind(item[name] ?? null) : "missing",
    );
    return { name, can: [...new Set(kinds)] };
  });
}

/** The `Student` of `Student[]` and `Array<Student>`. */
function findItemName(type: ts.TypeNode | undefined): string | undefined {
  if (!type) return;
  const isList = ts.isTypeReferenceNode(type) && type.typeName.getText() === "Array";
  const item = ts.isArrayTypeNode(type) ? type.elementType : isList && type.typeArguments?.[0];
  if (!item || !ts.isTypeReferenceNode(item)) return;
  return ts.isIdentifier(item.typeName) ? item.typeName.text : undefined;
}
