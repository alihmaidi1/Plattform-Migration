import ts from "typescript";

/** True for `app.locals`, which holds data for templates. It changes no route and no JSON. */
export function usesOnlyLocals(app: ts.Node): boolean {
  const { parent } = app;
  return ts.isPropertyAccessExpression(parent) && parent.name.text === "locals";
}
