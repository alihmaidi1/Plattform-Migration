import ts from "typescript";
import type { AppCall } from "./app-calls.js";
import { findEndOfChain } from "./find-end-of-chain.js";
import { passesAppOn } from "./passes-app-on.js";
import { classifyUsage, type ExpressUsage } from "./classify-usage.js";

/** Finds every place under a node that uses Express, in source order, so that none is dropped silently. */
export function findExpressUsages(node: ts.Node, checker: ts.TypeChecker): ExpressUsage[] {
  const usage = classifyUsage(node, checker);
  if (!usage) return findInNodes(listChildren(node), checker);
  switch (usage.kind) {
    case "app-call":
      return [usage, ...findInAppCall(usage.appCall, checker)];
    case "harmless-call":
      // The callback of app.listen() can use the app too.
      return [usage, ...findInNodes(usage.call.arguments, checker)];
    case "app-created":
    case "unsupported-app-usage":
    case "unsupported-express-usage":
      return [usage];
  }
}

function findInNodes(nodes: readonly ts.Node[], checker: ts.TypeChecker): ExpressUsage[] {
  return nodes.flatMap((node) => findExpressUsages(node, checker));
}

/** The uses of the app that the call hides: its result, and those in its arguments. */
function findInAppCall(appCall: AppCall, checker: ts.TypeChecker): ExpressUsage[] {
  const { call } = appCall;
  // The call itself is reported, so `express.json()` in `app.use(express.json())` is not.
  const inArguments = findInNodes(call.arguments, checker).filter(
    (usage) => usage.kind !== "unsupported-express-usage" || usage.reachesEveryApp,
  );
  return passesAppOn(appCall)
    ? [{ kind: "unsupported-app-usage", node: findEndOfChain(call) }, ...inArguments]
    : inArguments;
}

function listChildren(node: ts.Node): ts.Node[] {
  const children: ts.Node[] = [];
  // The braces matter: a returned value would stop forEachChild.
  ts.forEachChild(node, (child) => {
    children.push(child);
  });
  return children;
}
