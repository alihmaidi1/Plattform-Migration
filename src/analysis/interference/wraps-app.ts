import ts from "typescript";

/**
 * True for `root.use("/api", app)`, `app(req, res)` and `app.response.json = wrap`: other code
 * runs before the whole app, or changes what all its routes use.
 */
export function wrapsApp(app: ts.Node): boolean {
  const { parent } = app;
  if (ts.isPropertyAccessExpression(parent)) {
    return ["request", "response"].includes(parent.name.text);
  }
  if (!ts.isCallExpression(parent)) return false;
  const { expression: callee } = parent;
  return callee === app || (ts.isPropertyAccessExpression(callee) && callee.name.text === "use");
}
