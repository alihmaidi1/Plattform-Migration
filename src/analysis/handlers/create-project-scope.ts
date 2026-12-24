import { addWrite } from "../lists/index.js";
import { locate } from "../project/index.js";
import type { FunctionScope } from "./function-scope.js";
import { readCondition } from "./read-condition.js";
import { readOperand } from "./read-operand.js";
import type { FunctionReader } from "./function-reader.js";
import { readKnownList } from "./read-known-list.js";

/** The part of a scope that is the same for every function of the project. */
export function createProjectScope(
  reader: FunctionReader,
): Pick<
  FunctionScope,
  "hasBody" | "kept" | "project" | "readList" | "addWrite" | "readCondition" | "readOperand"
> {
  const { project, hasBody, writes } = reader;
  return {
    hasBody,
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
