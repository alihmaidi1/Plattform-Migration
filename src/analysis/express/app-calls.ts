import ts from "typescript";
import { findAppDeclaration } from "./find-app-declaration.js";
import { findSymbol } from "./find-symbol.js";

/** A call on the app, such as `app.get(...)`. */
export interface AppCall {
  method: string;
  call: ts.CallExpression;
  app: ts.VariableDeclaration;
}

export function findAppCall(node: ts.Node, checker: ts.TypeChecker): AppCall | undefined {
  if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return;
  const { expression: target, name } = node.expression;
  if (!ts.isIdentifier(target)) return;
  const symbol = findSymbol(target, checker);
  const app = symbol && findAppDeclaration(symbol, checker);
  return app && { method: name.text, call: node, app };
}

/** True for `app.listen(...)`, and for `app.get("env")`, which reads a setting. */
export function isHarmlessCall({ method, call }: AppCall): boolean {
  if (method === "listen") return true;
  const [first, second] = call.arguments;
  const hasSpread = first !== undefined && ts.isSpreadElement(first);
  return method === "get" && !second && !hasSpread;
}

/** The names that follow a call, such as `get` in `app.use(...).get(...)`. */
export function findChainedNames({ method, call }: AppCall): ts.MemberName[] {
  // app.route() is reported itself, and what follows it belongs to it.
  if (method === "route") return [];
  const names: ts.MemberName[] = [];
  let current: ts.Node = call;
  while (ts.isPropertyAccessExpression(current.parent)) {
    const { name, parent } = current.parent;
    if (name.text !== "listen") names.push(name);
    if (!ts.isCallExpression(parent)) break;
    current = parent;
  }
  return names;
}
