import ts from "typescript";
import { findAppCall } from "../express/index.js";
import { isGlobal, unwrap } from "../syntax/index.js";
import { runsCode } from "./runs-code.js";

/**
 * The code that `app.listen(port, callback)` runs when the app is ready. Every generated project
 * listens itself, so only this code is left. Nothing for any other code.
 */
export function findListenCode(
  node: ts.Expression,
  checker: ts.TypeChecker,
): readonly ts.Node[] | undefined {
  const appCall = findAppCall(unwrap(node), checker);
  if (appCall?.method !== "listen") return;
  const [, ...others] = appCall.call.arguments;
  const callbacks = [...appCall.call.arguments].filter((argument) => findBody(argument));
  const bodies = callbacks.flatMap((callback) => splitBody(callback));
  return [
    ...bodies.filter((code) => !isMessage(code, checker)),
    // Such as `cron.start`. The function behind a plain name is a part of its own.
    ...others.filter((argument) => !callbacks.includes(argument) && !isPlain(unwrap(argument))),
  ];
}

function splitBody(callback: ts.Expression): readonly ts.Node[] {
  const body = findBody(callback);
  if (!body) return [];
  return ts.isBlock(body) ? body.statements : [body];
}

function findBody(argument: ts.Expression): ts.ConciseBody | undefined {
  const node = unwrap(argument);
  return ts.isArrowFunction(node) || ts.isFunctionExpression(node) ? node.body : undefined;
}

function isPlain(node: ts.Expression): boolean {
  return ts.isIdentifier(node) || ts.isLiteralExpression(node);
}

/** Every generated project says itself that it listens, so a message needs no place. */
function isMessage(code: ts.Node, checker: ts.TypeChecker): boolean {
  const call = ts.isExpressionStatement(code) ? code.expression : code;
  if (!ts.isCallExpression(call) || !ts.isPropertyAccessExpression(call.expression)) return false;
  return isGlobal(call.expression.expression, "console", checker) && !call.arguments.some(runsCode);
}
