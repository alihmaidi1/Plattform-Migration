---
name: typescript-ast
description: How to read Express projects with the TypeScript Compiler API. Use when writing or changing code under src/analysis/, detecting a route or handler pattern, evaluating literals, resolving symbols, or reporting an unsupported construct.
---

# Reading source with the TypeScript Compiler API

Applies to `src/analysis/`. Never detect code with regular expressions or
string matching. Parse it and inspect nodes and symbols.

## Use the 6.0 compiler API

Pin `typescript` to `~6.0.3`. TypeScript 7 is a native rewrite. In 7.1 the
`typescript` entry point exports only version information: `ts.createProgram`
does not exist there, and the new API lives in `typescript/sync` and
`typescript/async` with different calls. Most examples, and everything in this
skill, use the 6.0 API.

Only `src/analysis/` imports `typescript`, so a later move to the 7.x API stays
inside that folder. Do not upgrade the major version as part of other work.

## Create one program

```ts
const program = ts.createProgram(rootFiles, {
  noEmit: true,
  allowJs: true,
  noLib: true,
  types: [],
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
});
const checker = program.getTypeChecker();
```

- Build one program per run. The checker is needed to resolve identifiers.
- `Bundler` finds both `./app` and `./app.js`. With `NodeNext`, an import without
  an extension is not resolved in an ES module, and its routes go unnoticed.
- `allowJs` is there only to report JavaScript files that use Express.
- `noEmit` matters: the source project is read only.
- Visit only files inside the source project. Skip `.d.ts` files and
  `node_modules`.
- Do not require the source project's dependencies to be installed. Detection
  must work when `@types/express` is missing, so do not rely on
  `checker.getTypeAtLocation` returning `Express`.
- Syntax errors come from `program.getSyntacticDiagnostics()`. Report the file
  and do not extract routes from it.

## Find the app by symbol, not by name

`app` is only a convention, and `map.get("/hello")` looks like a route. Follow
the identifier to its declaration, then to the import.

```ts
/** True when `identifier` is a variable initialised by calling the default import of "express". */
export function isExpressApp(identifier: ts.Identifier, checker: ts.TypeChecker): boolean {
  const declaration = checker.getSymbolAtLocation(identifier)?.valueDeclaration;
  if (!declaration || !ts.isVariableDeclaration(declaration)) return false;
  if (!(ts.getCombinedNodeFlags(declaration) & ts.NodeFlags.Const)) return false;
  const init = declaration.initializer;
  if (!init || !ts.isCallExpression(init) || !ts.isIdentifier(init.expression)) return false;
  const imported = checker.getSymbolAtLocation(init.expression)?.declarations?.[0];
  return (
    imported !== undefined &&
    ts.isImportClause(imported) &&
    ts.isStringLiteral(imported.parent.moduleSpecifier) &&
    imported.parent.moduleSpecifier.text === "express"
  );
}
```

This covers `import express from "express"` and a `const` app. Anything else,
such as `require`, `import * as express` or a `let` app, is unsupported until a
fixture covers it. For a named import, call `checker.getAliasedSymbol` only when
the symbol has `ts.SymbolFlags.Alias`; on other symbols it throws.

## The V0.1 pattern

A route is supported when all of these hold:

1. The call is `<app>.get(path, handler)` with exactly two arguments. With one
   argument, `app.get("env")` reads an Express setting. It is not a route and
   needs no diagnostic.
2. `path` is a string literal without parameters or pattern characters
   (`:`, `*`, `?`, `+`, `(`, `)`, `{`, `}`).
3. `handler` is an inline arrow function or function expression.
4. Its body is a single `res.json(<literal>)` or
   `res.status(<number>).json(<literal>)`, as an expression body, a statement or
   a `return`.
5. `res` resolves to the handler's second parameter. The parameter can have any
   name, so compare symbols, not text.

Everything else that is a call on the app gets a diagnostic: other methods,
`app.use`, `Router()`, middleware arguments, named handlers, dynamic bodies.
Middleware matters even when the route itself is supported, because
`app.use(...)` can change every response. `app.listen` is expected and ignored.

## Evaluate literals explicitly

```ts
type Evaluated = { ok: true; value: JsonValue } | { ok: false; node: ts.Node };

/** Evaluates a literal expression. Anything else is returned as the offending node. */
export function evaluateLiteral(node: ts.Expression): Evaluated {
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) {
    return evaluateLiteral(node.expression);
  }
  if (ts.isStringLiteralLike(node)) return { ok: true, value: node.text };
  if (ts.isNumericLiteral(node)) return { ok: true, value: Number(node.text) };
  if (
    ts.isPrefixUnaryExpression(node) &&
    node.operator === ts.SyntaxKind.MinusToken &&
    ts.isNumericLiteral(node.operand)
  ) {
    return { ok: true, value: -Number(node.operand.text) };
  }
  if (node.kind === ts.SyntaxKind.TrueKeyword) return { ok: true, value: true };
  if (node.kind === ts.SyntaxKind.FalseKeyword) return { ok: true, value: false };
  if (node.kind === ts.SyntaxKind.NullKeyword) return { ok: true, value: null };
  if (ts.isArrayLiteralExpression(node)) return evaluateArray(node);
  if (ts.isObjectLiteralExpression(node)) return evaluateObject(node);
  return { ok: false, node };
}

function evaluateArray(node: ts.ArrayLiteralExpression): Evaluated {
  const items: JsonValue[] = [];
  for (const element of node.elements) {
    const item = evaluateLiteral(element);
    if (!item.ok) return item;
    items.push(item.value);
  }
  return { ok: true, value: items };
}

function evaluateObject(node: ts.ObjectLiteralExpression): Evaluated {
  const entries: [string, JsonValue][] = [];
  for (const property of node.properties) {
    if (!ts.isPropertyAssignment(property)) return { ok: false, node: property };
    const name = property.name;
    if (!ts.isIdentifier(name) && !ts.isStringLiteral(name)) return { ok: false, node: name };
    const item = evaluateLiteral(property.initializer);
    if (!item.ok) return item;
    entries.push([name.text, item.value]);
  }
  return { ok: true, value: Object.fromEntries(entries) };
}
```

`JsonValue` comes from `src/models/`. Notes:

- Return the exact node that failed, so the diagnostic points at
  `Date.now()` and not at the whole route.
- Never evaluate source code with `eval`, `vm` or `import`.
- Reject the key `__proto__`, which sets the prototype, and a number that becomes
  `Infinity`, which `JSON.stringify` writes as `null`.
- `undefined` is not JSON. `res.json({ a: undefined })` drops the key, so treat
  it as unsupported and do not map it to `null`.
- `Object.fromEntries` reproduces JavaScript's rules: a repeated key keeps the
  last value, and integer-like keys come first.

## Report unsupported patterns

```ts
const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
diagnostics.push({
  code: "unsupported-response-body",
  message: "Response body is not a static JSON literal.",
  source: { file: relativePath, line: line + 1 },
});
```

- Lines from the compiler start at 0. Reports start at 1.
- Use `node.getStart(sourceFile)`. `node.pos` includes leading comments and
  whitespace and gives the wrong line.
- One route gives either a `RouteModel` or a diagnostic, never both and never
  neither.
- Do not convert part of a handler. If one statement is unsupported, the route
  is unsupported.

## Common mistakes

| Mistake | Correct approach |
| --- | --- |
| `node.getText() === "app"` | Resolve the symbol |
| `node.kind === 213` | `ts.isCallExpression(node)`; kind numbers change between versions |
| `forEachChild` without recursion | Call the visitor on each child |
| Returning a value from the `forEachChild` callback by accident | A truthy return stops the traversal |
| Casting with `as ts.CallExpression` | Use the `ts.is*` guards |
| Putting nodes in the result | Copy plain values into the model |
