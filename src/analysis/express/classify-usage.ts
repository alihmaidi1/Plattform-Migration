import ts from "typescript";
import { type AppCall, findAppCall, findChainedNames, isHarmlessCall } from "./app-calls.js";
import { isExpressImport, loadsExpressIndirectly } from "./express-imports.js";
import { findAppDeclaration } from "./find-app-declaration.js";
import { findSymbol } from "./find-symbol.js";
import { isImportName, isInType } from "./identifier-position.js";
import { reachesEveryApp } from "./reaches-every-app.js";

export type ExpressUsage =
  | { kind: "app-created" }
  | { kind: "app-call"; appCall: AppCall; chainedNames: ts.MemberName[] }
  | { kind: "harmless-call"; call: ts.CallExpression }
  | { kind: "unsupported-app-usage"; node: ts.Node }
  | { kind: "unsupported-express-usage"; node: ts.Node; reachesEveryApp: boolean };

/** Decides how a single node uses Express. Its children are not looked at. */
export function classifyUsage(node: ts.Node, checker: ts.TypeChecker): ExpressUsage | undefined {
  const appCall = findAppCall(node, checker);
  if (appCall) {
    return isHarmlessCall(appCall)
      ? { kind: "harmless-call", call: appCall.call }
      : { kind: "app-call", appCall, chainedNames: findChainedNames(appCall) };
  }
  if (loadsExpressIndirectly(node)) {
    return { kind: "unsupported-express-usage", node, reachesEveryApp: false };
  }
  return ts.isIdentifier(node) ? classifyIdentifier(node, checker) : undefined;
}

function classifyIdentifier(
  identifier: ts.Identifier,
  checker: ts.TypeChecker,
): ExpressUsage | undefined {
  if (isImportName(identifier) || isInType(identifier)) return;
  const symbol = findSymbol(identifier, checker);
  if (!symbol) return;
  if (isExpressImport(symbol)) {
    if (createsApp(identifier.parent, checker)) return;
    return {
      kind: "unsupported-express-usage",
      node: identifier,
      reachesEveryApp: reachesEveryApp(identifier, symbol),
    };
  }
  const app = findAppDeclaration(symbol, checker);
  return app && classifyAppName(identifier, app);
}

function classifyAppName(
  identifier: ts.Identifier,
  app: ts.VariableDeclaration,
): ExpressUsage | undefined {
  const { parent } = identifier;
  if (app.name === identifier) return { kind: "app-created" };
  // A file that imports the app is read too, so exporting it hides nothing.
  if (ts.isExportSpecifier(parent) || ts.isExportAssignment(parent)) return;
  return { kind: "unsupported-app-usage", node: identifier };
}

/** True for the call in `const app = express()`, which is counted by the name `app`. */
function createsApp(call: ts.Node, checker: ts.TypeChecker): boolean {
  if (!ts.isCallExpression(call) || !ts.isVariableDeclaration(call.parent)) return false;
  const { name } = call.parent;
  const symbol = ts.isIdentifier(name) ? findSymbol(name, checker) : undefined;
  return symbol !== undefined && findAppDeclaration(symbol, checker) === call.parent;
}
