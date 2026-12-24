import type ts from "typescript";
import type { ListModel } from "../../models/index.js";
import { findListDeclaration, readList } from "../lists/index.js";
import { failure, requiredBy, type Result } from "../problems/index.js";
import type { SourceProject } from "../project/index.js";

export type KnownLists = Map<ts.Node, Result<ListModel>>;

/** Reads each list once. A problem inside the list is reported at the code that needs it. */
export function readKnownList(
  name: ts.Expression,
  { project, lists }: { project: SourceProject; lists: KnownLists },
): Result<ListModel> | undefined {
  const declaration = findListDeclaration(name, project);
  if (!declaration) return;
  const list = lists.get(declaration.node) ?? readList(declaration, project);
  lists.set(declaration.node, list);
  return list.ok ? list : failure(requiredBy(list.problem, name));
}
