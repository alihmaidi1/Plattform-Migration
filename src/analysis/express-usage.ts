import ts from "typescript";
import {
  findAppDeclaration,
  findSymbol,
  isExpressImport,
  loadsExpressIndirectly,
} from "./express-symbols.js";
import type { Problem } from "./problem.js";

/** A call such as `app.get(...)` that sets something up on the app. */
export interface AppCall {
  method: string;
  call: ts.CallExpression;
  app: ts.VariableDeclaration;
}

export type ExpressUsage =
  | { kind: "app-created" }
  | { kind: "app-call"; appCall: AppCall }
  | { kind: "problem"; problem: Problem };

/** Finds every place that uses Express, in source order, so that none is dropped silently. */
export function* findExpressUsages(
  node: ts.Node,
  checker: ts.TypeChecker,
): Generator<ExpressUsage> {
  const appCall = readAppCall(node, checker);
  if (appCall) {
    if (!isHarmless(appCall)) {
      yield { kind: "app-call", appCall };
      yield* findChainedCalls(appCall);
      return;
    }
    for (const argument of appCall.call.arguments) yield* findExpressUsages(argument, checker);
    return;
  }
  if (loadsExpressIndirectly(node)) {
    yield expressProblem(node);
    return;
  }
  if (ts.isIdentifier(node)) {
    const usage = readIdentifier(node, checker);
    if (usage) yield usage;
  }
  // forEachChild takes a callback, which cannot yield.
  const children: ts.Node[] = [];
  ts.forEachChild(node, (child) => {
    children.push(child);
  });
  for (const child of children) yield* findExpressUsages(child, checker);
}

function readAppCall(node: ts.Node, checker: ts.TypeChecker): AppCall | undefined {
  if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return;
  const { expression: target, name } = node.expression;
  if (!ts.isIdentifier(target)) return;
  const symbol = findSymbol(target, checker);
  const app = symbol && findAppDeclaration(symbol, checker);
  return app && { method: name.text, call: node, app };
}

/** `app.listen(...)` is expected, and `app.get("env")` with one argument reads a setting. */
function isHarmless({ method, call }: AppCall): boolean {
  if (method === "listen") return true;
  const [first, second] = call.arguments;
  return method === "get" && !second && !(first && ts.isSpreadElement(first));
}

/** Reports `.get(...)` in `app.use(...).get(...)`. */
function* findChainedCalls({ method, call }: AppCall): Generator<ExpressUsage> {
  // app.route() is reported itself, and what follows it belongs to it.
  if (method === "route") return;
  let current: ts.Node = call;
  while (ts.isPropertyAccessExpression(current.parent)) {
    const { name, parent } = current.parent;
    if (name.text !== "listen") {
      const message =
        "Calls chained on the app are not supported. Call the app in a new statement.";
      yield {
        kind: "problem",
        problem: { code: "unsupported-route-registration", message, node: name },
      };
    }
    if (!ts.isCallExpression(parent)) return;
    current = parent;
  }
}

function readIdentifier(
  identifier: ts.Identifier,
  checker: ts.TypeChecker,
): ExpressUsage | undefined {
  const { parent } = identifier;
  if (isImportName(parent) || isInType(identifier)) return;
  const symbol = findSymbol(identifier, checker);
  if (!symbol) return;
  if (isExpressImport(symbol)) {
    return createsKnownApp(parent, checker) ? undefined : expressProblem(identifier);
  }
  const app = findAppDeclaration(symbol, checker);
  if (!app) return;
  if (app.name === identifier) return { kind: "app-created" };
  // A file that imports the app is read too, so exporting it hides nothing.
  if (ts.isExportSpecifier(parent) || ts.isExportAssignment(parent)) return;
  const message = "The app is used in a way that may add routes or change responses.";
  return { kind: "problem", problem: { code: "unsupported-app-usage", message, node: identifier } };
}

function isImportName(parent: ts.Node): boolean {
  return ts.isImportClause(parent) || ts.isImportSpecifier(parent) || ts.isNamespaceImport(parent);
}

/** True inside a type, also for the left part of `express.Request` and in `extends Request`. */
function isInType(identifier: ts.Identifier): boolean {
  let name: ts.Node = identifier;
  while (ts.isQualifiedName(name.parent) || ts.isPropertyAccessExpression(name.parent)) {
    name = name.parent;
  }
  const { parent } = name;
  // A class that extends a value uses it when the program runs.
  if (ts.isExpressionWithTypeArguments(parent)) return ts.isPartOfTypeNode(parent);
  return ts.isTypeNode(parent);
}

/** True for the call in `const app = express()`, whose usage is reported by the name `app`. */
function createsKnownApp(call: ts.Node, checker: ts.TypeChecker): boolean {
  if (!ts.isCallExpression(call) || !ts.isVariableDeclaration(call.parent)) return false;
  const { name } = call.parent;
  const symbol = ts.isIdentifier(name) ? findSymbol(name, checker) : undefined;
  return symbol !== undefined && findAppDeclaration(symbol, checker) === call.parent;
}

function expressProblem(node: ts.Node): ExpressUsage {
  const message =
    'Express is used in an unsupported way. Only `import express from "express"` with `const app = express()` is read.';
  return { kind: "problem", problem: { code: "unsupported-express-usage", message, node } };
}
