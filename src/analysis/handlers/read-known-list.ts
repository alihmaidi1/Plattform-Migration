import type ts from "typescript";
import type { ListModel } from "../../models/index.js";
import { findListDeclaration, type ListWrites, readList } from "../lists/index.js";
import { failure, reportEmptyList, requiredBy, type Result } from "../problems/index.js";
import type { SourceProject } from "../project/index.js";

export type KnownLists = Map<ts.Node, Result<ListModel>>;

/** Only a route that adds an item can use a list of which nobody knows the fields yet. */
export type ListUse = "read" | "add";

/** Reads each list once. A problem inside the list is reported at the code that needs it. */
export function readKnownList(
  name: ts.Expression,
  use: ListUse,
  reader: { project: SourceProject; lists: KnownLists; writes: ListWrites },
): Result<ListModel> | undefined {
  const { project, lists, writes } = reader;
  const declaration = findListDeclaration(name, project);
  if (!declaration) return;
  const list = lists.get(declaration.node) ?? readList(declaration, project, writes);
  lists.set(declaration.node, list);
  if (!list.ok) return failure(requiredBy(list.problem, name));
  const isUnknown = use === "read" && list.value.fields.length === 0;
  return isUnknown ? failure(requiredBy(reportEmptyList(declaration.node), name)) : list;
}
