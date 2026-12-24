import type ts from "typescript";
import { type Problem, reportFunctionStatement, reportStatement } from "../problems/index.js";
import type { FunctionScope } from "./function-scope.js";

/** Reports code that is not supported, with what the handler or the other function can do. */
export function reportCode(node: ts.Node, { response }: FunctionScope): Problem {
  return response ? reportStatement(node) : reportFunctionStatement(node);
}
