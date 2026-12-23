import ts from "typescript";
import { classifyUsage, type ExpressUsage } from "./classify-usage.js";

/** Finds every place under a node that uses Express, in source order, so that none is dropped silently. */
export function findExpressUsages(node: ts.Node, checker: ts.TypeChecker): ExpressUsage[] {
  const usage = classifyUsage(node, checker);
  const inner = nodesToSearch(node, usage).flatMap((child) => findExpressUsages(child, checker));
  return usage ? [usage, ...inner] : inner;
}

function nodesToSearch(node: ts.Node, usage: ExpressUsage | undefined): readonly ts.Node[] {
  if (!usage) return listChildren(node);
  // The callback of app.listen() can use the app too.
  if (usage.kind === "harmless-call") return usage.call.arguments;
  // Any other usage is converted or reported as a whole.
  return [];
}

function listChildren(node: ts.Node): ts.Node[] {
  const children: ts.Node[] = [];
  // The braces matter: a returned value would stop forEachChild.
  ts.forEachChild(node, (child) => {
    children.push(child);
  });
  return children;
}
