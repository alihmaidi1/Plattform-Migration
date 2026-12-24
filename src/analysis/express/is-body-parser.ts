import ts from "typescript";
import type { AppCall } from "./app-calls.js";
import { isExpressDefaultImport } from "./express-imports.js";
import { findSymbol } from "./find-symbol.js";

/** True for `app.use(express.json())`, without a path and without options. */
export function isBodyParser({ method, call }: AppCall, checker: ts.TypeChecker): boolean {
  const [parser, extra] = call.arguments;
  if (method !== "use" || !parser || extra || !ts.isCallExpression(parser)) return false;
  const { expression: callee } = parser;
  if (parser.arguments.length > 0 || !ts.isPropertyAccessExpression(callee)) return false;
  if (callee.name.text !== "json" || !ts.isIdentifier(callee.expression)) return false;
  const symbol = findSymbol(callee.expression, checker);
  return symbol !== undefined && isExpressDefaultImport(symbol);
}
