import type { FunctionModel } from "../../models/index.js";
import { findCommentsAbove, findLostComments } from "../comments/index.js";
import { locate, type SourceProject } from "../project/index.js";
import type { FoundFunction } from "./find-function.js";

/** Where a function stands, with its comments. */
export function describeFunction(
  { node, statements }: Pick<FoundFunction, "node" | "statements">,
  { root }: SourceProject,
): Pick<FunctionModel, "source" | "comments" | "lostComments"> {
  const file = node.getSourceFile();
  return {
    source: locate(file, node.getStart(), root),
    comments: statements.flatMap(findCommentsAbove),
    lostComments: statements
      .flatMap((statement) => findLostComments(statement, statement))
      .map((position) => locate(file, position, root)),
  };
}
