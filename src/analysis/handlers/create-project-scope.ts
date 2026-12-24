import { addWrite } from "../lists/index.js";
import { locate } from "../project/index.js";
import type { FunctionNode } from "./find-function.js";
import type { FunctionScope } from "./function-scope.js";
import { readCondition } from "./read-condition.js";
import { readOperand } from "./read-operand.js";
import type { FunctionReader } from "./function-reader.js";
import { readKnownList } from "./read-known-list.js";

/** The part of the scope of a function that does not depend on its parameters. */
export function createProjectScope(
  owner: FunctionNode,
  reader: FunctionReader,
): Pick<
  FunctionScope,
  | "owner"
  | "hasBody"
  | "body"
  | "checked"
  | "kept"
  | "project"
  | "readList"
  | "addWrite"
  | "readCondition"
  | "readOperand"
> {
  const { project, hasBody, bodies, writes } = reader;
  return {
    owner,
    hasBody,
    body: bodies.get(owner),
    checked: new Map(),
    kept: new Map(),
    project,
    readList: (name, use) => readKnownList(name, use, reader),
    addWrite: (list, write, node) => {
      const { file } = locate(node.getSourceFile(), node.getStart(), project.root);
      addWrite(writes, list, { ...write, place: `${file}#${String(node.getStart())}` });
    },
    readCondition,
    readOperand,
  };
}
