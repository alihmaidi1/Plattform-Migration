import ts from "typescript";

const SHARED_BY_ALL_APPS = ["application", "request", "response"];

/** True for `root.use("/api", app)` and `app(req, res)`: other code runs before the whole app. */
export function wrapsApp(app: ts.Node): boolean {
  const { parent } = app;
  if (!ts.isCallExpression(parent)) return false;
  const { expression: callee } = parent;
  return callee === app || (ts.isPropertyAccessExpression(callee) && callee.name.text === "use");
}

/** True for `express.response` and similar, whose changes reach every app. */
export function changesExpress(express: ts.Node): boolean {
  const { parent } = express;
  return ts.isPropertyAccessExpression(parent) && SHARED_BY_ALL_APPS.includes(parent.name.text);
}
