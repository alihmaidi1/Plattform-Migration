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
/** The `const app = express()` that a symbol refers to, also through an import. */
export function findAppDeclaration(
  symbol: ts.Symbol,
  checker: ts.TypeChecker,
): ts.VariableDeclaration | undefined {
  // getAliasedSymbol throws for a symbol that is not an alias.
  const isAlias = (symbol.flags & ts.SymbolFlags.Alias) !== 0;
  const target = isAlias ? checker.getAliasedSymbol(symbol) : symbol;
  const declaration = target.valueDeclaration;
  if (!declaration || !ts.isVariableDeclaration(declaration)) return;
  return isConst(declaration) && callsExpress(declaration.initializer, checker)
    ? declaration
    : undefined;
}

function isConst(declaration: ts.VariableDeclaration): boolean {
  return (ts.getCombinedNodeFlags(declaration) & ts.NodeFlags.Const) !== 0;
}

function callsExpress(node: ts.Expression | undefined, checker: ts.TypeChecker): boolean {
  if (!node || !ts.isCallExpression(node) || !ts.isIdentifier(node.expression)) return false;
  const symbol = findSymbol(node.expression, checker);
  return symbol !== undefined && isExpressDefaultImport(symbol);
}
```

This is `src/analysis/express/find-app-declaration.ts`. It covers
`import express from "express"` and a `const` app. Anything else, such as `require`,
`import * as express` or a `let` app, is unsupported until a fixture covers it. For a named import, call `checker.getAliasedSymbol` only when
the symbol has `ts.SymbolFlags.Alias`; on other symbols it throws.

## The V0.1 pattern

A route is supported when all of these hold:

1. The call is `<app>.get(path, handler)` with exactly two arguments. With one
   argument, `app.get("env")` reads an Express setting. It is not a route and
   needs no diagnostic.
2. It is a statement at the top level of the file that creates the app, and the
   project has only one app.
3. `path` is a string literal of plain URL text that matches `STATIC_PATH` in
   `read-path.ts`, and no earlier GET call has the same path.
4. `handler` is an inline arrow function or function expression, not a generator,
   with at most three plain parameters.
5. Its body is a single `res.json(<literal>)` or
   `res.status(<number>).json(<literal>)`, as an expression body, a statement or
   a `return`.
6. The status is from 200 to 599, except 204, 205 and 304, which send no body.
7. `res` resolves to the handler's second parameter. The parameter can have any
   name, so compare symbols, not text.

Everything else that is a call on the app gets a diagnostic: other methods,
`app.use`, `Router()`, middleware arguments, named handlers, dynamic bodies.
Middleware matters even when the route itself is supported, because
`app.use(...)` can change every response. `src/analysis/interference/` therefore rejects
a route that earlier unsupported code may affect (D-011). `app.listen` is expected and ignored.

## Evaluate literals explicitly

```ts
/** Reads a literal expression. The problem points at the exact part that is not a literal. */
export function readJson(node: ts.Expression): Result<JsonValue> {
  if (
    ts.isParenthesizedExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node)
  ) {
    return readJson(node.expression);
  }
  if (ts.isStringLiteralLike(node)) return success(node.text);
  if (ts.isNumericLiteral(node)) return readNumber(node, node, 1);
  if (
    ts.isPrefixUnaryExpression(node) &&
    node.operator === ts.SyntaxKind.MinusToken &&
    ts.isNumericLiteral(node.operand)
  ) {
    return readNumber(node, node.operand, -1);
  }
  if (node.kind === ts.SyntaxKind.TrueKeyword) return success(true);
  if (node.kind === ts.SyntaxKind.FalseKeyword) return success(false);
  if (node.kind === ts.SyntaxKind.NullKeyword) return success(null);
  if (ts.isArrayLiteralExpression(node)) return readArray(node);
  if (ts.isObjectLiteralExpression(node)) return readObject(node);
  return failure(reportResponseBody(node));
}

function readNumber(
  node: ts.Expression,
  literal: ts.NumericLiteral,
  sign: 1 | -1,
): Result<JsonValue> {
  const value = sign * Number(literal.text);
  // JSON has no Infinity: JSON.stringify writes null for it.
  return Number.isFinite(value) ? success(value) : failure(reportResponseBody(node));
}

function readArray(node: ts.ArrayLiteralExpression): Result<JsonValue> {
  const items: JsonValue[] = [];
  for (const element of node.elements) {
    const item = readJson(element);
    if (!item.ok) return item;
    items.push(item.value);
  }
  return success(items);
}

function readObject(node: ts.ObjectLiteralExpression): Result<JsonValue> {
  const entries: [string, JsonValue][] = [];
  for (const property of node.properties) {
    if (!ts.isPropertyAssignment(property)) return failure(reportResponseBody(property));
    const name = property.name;
    if (!ts.isIdentifier(name) && !ts.isStringLiteral(name))
      return failure(reportResponseBody(name));
    // This key sets the prototype instead of a property, so the JSON does not contain it.
    if (name.text === "__proto__") return failure(reportResponseBody(name));
    const item = readJson(property.initializer);
    if (!item.ok) return item;
    entries.push([name.text, item.value]);
  }
  return success(Object.fromEntries(entries));
}
```

This is `src/analysis/routes/read-json.ts`. Notes:

- Report the exact node that failed, so the diagnostic points at
  `Date.now()` and not at the whole route.
- Never evaluate source code with `eval`, `vm` or `import`.
- Reject the key `__proto__`, which sets the prototype, and a number that becomes
  `Infinity`, which `JSON.stringify` writes as `null`.
- `undefined` is not JSON. `res.json({ a: undefined })` drops the key, so treat
  it as unsupported and do not map it to `null`.
- `Object.fromEntries` reproduces JavaScript's rules: a repeated key keeps the
  last value, and integer-like keys come first.

## Try every way to write the same code

JavaScript has several ways to write one call, and an author tries only the one they
think of. Before a pattern counts as done, go through these forms for each part of it: the
target, the method name, the arguments and the values.

| Form | Example | Today |
| --- | --- | --- |
| Optional call | `app?.get(...)`, `res?.json(1)` | Read |
| Type argument | `app.get<Params>(...)` | Read |
| Escaped letters | `"/\u0061"`, `app.\u0067et(...)` | Read as `/a` and `get` |
| Parentheses | `(app).get(...)`, `res.json((1))` | Read around a JSON value, else reported |
| `as` and `satisfies` | `(app as Express).get(...)`, `res.json({} as X)` | Read around a JSON value, else reported |
| `!` and `<X>` | `app!.get(...)`, `res.json(<X>{})` | Reported |
| Name in brackets | `app["get"](...)`, `{ ["a"]: 1 }` | Reported |
| Taken out first | `const { get } = app`, `app.get.call(app, ...)` | Reported |
| Result passed on | `secure(app.get(...))`, `const api = app.set(...)` | Reported, and later routes are not read |
| Part of a larger expression | `x && app.get(...)`, `void app.get(...)` | Reported |
| Same name, other value | `{ const app = new Map(); app.get("/a", f); }` | Ignored |

Each form is either read with the same result as the plain one, or reported. Reporting is
always acceptable. Silence is a bug, unless the code has nothing to do with Express. Add the
forms that the change affects as cases, and update the table when a result changes.

Compare `node.text` or `name.text`, never the source text, so that escapes are already
resolved.

## The version of Express

`findUnsupportedVersion` in `analysis/express/` holds the versions that are supported. Add a
new one only after `npm run test:e2e` has run with it, because the difference table in
`migration-testing` may change.

## Comments are not nodes

`forEachChild` does not visit comments, so they disappear without anyone noticing. Prettier
counts them and stops when one was not printed. Here a comment that belongs to a converted
route is either copied or reported (D-015):

| Comment | Result |
| --- | --- |
| Directly above the route, without an empty line between | Copied to the action |
| Inside the route, or after it on the same line | Reported with its file and line. The route is still converted |
| Anywhere else, such as a licence at the top of the file | Neither. It belongs to no route |

- `ts.getLeadingCommentRanges(text, node.pos)` and `ts.getTrailingCommentRanges(text,
  node.end)` give the ranges around a node. Do not search the text for `//`, which also
  appears in strings such as `"https://..."`.
- Such a report is a note about a route that was converted. It must not read like a route
  that was lost.
- A comment that is an instruction for a tool, such as `// @ts-ignore` or
  `// eslint-disable-next-line`, says nothing about the C# code. Leave it out of both.

## Report unsupported patterns

```ts
if (!STATIC_PATH.test(node.text)) return failure(reportPathPattern(node));
```

Each `report...` function in `src/analysis/problems/` holds one message and gives a
`Problem` with the file and position of the node. `buildReport` turns it into a
`Diagnostic` with a relative path and a line.

- Lines from the compiler start at 0. Reports start at 1.
- Use `node.getStart()`. `node.pos` includes leading comments and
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
