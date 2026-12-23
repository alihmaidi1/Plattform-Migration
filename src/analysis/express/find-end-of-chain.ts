import ts from "typescript";

/** The last call in `app.get(...).get(...)`. In `secure(app.get(...))` it is the inner call. */
export function findEndOfChain(call: ts.CallExpression): ts.CallExpression {
  const access = call.parent;
  if (!ts.isPropertyAccessExpression(access)) return call;
  const next = access.parent;
  return ts.isCallExpression(next) && next.expression === access ? findEndOfChain(next) : call;
}
