import ts from "typescript";
import type { AppCall } from "./app-calls.js";
import { findEndOfChain } from "./find-end-of-chain.js";

/** These give something else than the app. */
const OTHER_RESULTS = ["disabled", "enabled", "listen", "path", "route"];

/**
 * True when other code gets the app as the result of a call, as in `secure(app.get(...))` and
 * `const api = app.set(...)`. In a chain, the last call decides.
 */
export function passesAppOn({ method, call }: AppCall): boolean {
  // What follows app.route() belongs to the route.
  if (method === "route") return false;
  const last = findEndOfChain(call);
  return !givesOtherResult(last) && !isUnused(last);
}

function givesOtherResult({ expression }: ts.CallExpression): boolean {
  return ts.isPropertyAccessExpression(expression) && OTHER_RESULTS.includes(expression.name.text);
}

/** True for `call();` and for forms such as `ready && call();`, whose value nobody gets. */
function isUnused(expression: ts.Node): boolean {
  const { parent } = expression;
  if (ts.isExpressionStatement(parent) || ts.isVoidExpression(parent)) return true;
  if (ts.isArrowFunction(parent)) return isForEachCallback(parent);
  const givesSameValue =
    ts.isParenthesizedExpression(parent) ||
    ts.isConditionalExpression(parent) ||
    (ts.isBinaryExpression(parent) && isChoice(parent.operatorToken.kind));
  return givesSameValue && isUnused(parent);
}

/** True for the function in `paths.forEach((path) => app.post(path, handler))`. */
function isForEachCallback({ parent }: ts.ArrowFunction): boolean {
  if (!ts.isCallExpression(parent)) return false;
  const { expression } = parent;
  return ts.isPropertyAccessExpression(expression) && expression.name.text === "forEach";
}

function isChoice(operator: ts.SyntaxKind): boolean {
  return [
    ts.SyntaxKind.AmpersandAmpersandToken,
    ts.SyntaxKind.BarBarToken,
    ts.SyntaxKind.QuestionQuestionToken,
    ts.SyntaxKind.CommaToken,
  ].includes(operator);
}
