import ts from "typescript";
import { type AppCall, findEndOfChain } from "../express/index.js";

/** The statement of a call at the top level. In a function or condition it may never run. */
export function findDirectStatement({ call, app }: AppCall): ts.Statement | undefined {
  const statement = findEndOfChain(call).parent;
  const isDirect = ts.isExpressionStatement(statement) && statement.parent === app.getSourceFile();
  return isDirect ? statement : undefined;
}
