---
name: typescript-ast
description: How to read a TypeScript project with the TypeScript Compiler API. Use when writing or changing code that reads source files, resolves symbols, evaluates literals or reports code that it does not understand.
---

# Reading source with the TypeScript Compiler API

Lessons from the old tool that hold for any reader. The new reader starts with V0.2, and this skill is then rewritten for it.
Never detect code with regular expressions or string matching. Parse it and inspect nodes and symbols.

## Use the 6.0 compiler API (D-003)

Pin `typescript` to `~6.0.3`. TypeScript 7 is a native rewrite. In 7.1 the `typescript` entry point has no `ts.createProgram`, and the new
API lives in `typescript/sync` and `typescript/async` with different calls.

Keep the imports of `typescript` in one place, so that a later move stays there. No compiler type leaves that place.

## Create one program

- Build one program per run. The checker is needed to resolve identifiers.
- Module resolution `Bundler` finds both `./app` and `./app.js`. With `NodeNext`, an import without an extension is not resolved in an ES
  module, and its code goes unnoticed.
- Set `noEmit`: the source project is read only.
- Visit only files inside the source project. Skip `.d.ts` files and `node_modules`.
- Do not require the packages of the source to be installed. Reading must work when `@types/express` is missing, so do not rely on
  `checker.getTypeAtLocation` returning a type of the framework.
- Syntax errors come from `program.getSyntacticDiagnostics()`. Report the file and read nothing from it, although the compiler repairs it.

## Follow the symbol, not the name

`app` is only a convention, and `map.get("/hello")` looks like a route. Follow the identifier to its declaration, then to the import.
Call `checker.getAliasedSymbol` only when the symbol has `ts.SymbolFlags.Alias`; on other symbols it throws.

A type in the source is a promise, not a proof. TypeScript does not check it when the project runs.

## Evaluate literals explicitly

- Never evaluate source code with `eval`, `vm` or `import`.
- Report the exact node that failed, so that the entry points at `Date.now()` and not at the whole route.
- `undefined` is not `null`: `JSON.stringify({ a: undefined })` drops the key.
- A repeated key keeps the last value, and keys that look like integers come first.
- Reject the key `__proto__`, and a number that becomes `Infinity`.

## Try every way to write the same code

JavaScript has several ways to write one call, and an author tries only the one they think of. Before a pattern counts as done, go
through these forms for each part of it: the target, the method name, the arguments and the values.

| Form | Example |
| --- | --- |
| Optional call | `app?.get(...)` |
| Type argument | `app.get<Params>(...)` |
| Escaped letters | `"/\u0061"`, `app.\u0067et(...)` |
| Parentheses | `(app).get(...)` |
| `as`, `satisfies`, `!` and `<X>` | `(app as Express).get(...)` |
| Name in brackets | `app["get"](...)` |
| Taken out first | `const { get } = app`, `app.get.call(app, ...)` |
| Result passed on | `secure(app.get(...))` |
| Part of a larger expression | `x && app.get(...)` |
| In a loop over a list | `routes.forEach((route) => app.use(route.path, route.router))` |
| Same name, other value | `{ const app = new Map(); app.get("/a", f); }`, which has to be ignored |

Each form is either read with the same result as the plain one, or reported. Silence is a bug, unless the code has nothing to do with
what is searched.

Compare `node.text` or `name.text`, never the source text, so that escapes are already resolved.

## Comments are not nodes

`forEachChild` does not visit comments, so they disappear without anyone noticing. `ts.getLeadingCommentRanges(text, node.pos)` and
`ts.getTrailingCommentRanges(text, node.end)` give the ranges around a node. Do not search the text for `//`, which also
appears in strings such as `"https://..."`. A comment that belongs to code that is converted has to be copied or reported.

## Common mistakes

| Mistake | Correct approach |
| --- | --- |
| `node.getText() === "app"` | Resolve the symbol |
| `node.kind === 213` | `ts.isCallExpression(node)`; kind numbers change between versions |
| `forEachChild` without recursion | Call the visitor on each child |
| Returning a value from the `forEachChild` callback by accident | A truthy return stops the traversal |
| Casting with `as ts.CallExpression` | Use the `ts.is*` guards |
| `node.pos` for the line of a report | `node.getStart()`. `pos` includes comments and spaces |
| The line of the compiler in a report | Lines of the compiler start at 0, and reports start at 1 |
| Putting nodes in the result | Copy plain values |
