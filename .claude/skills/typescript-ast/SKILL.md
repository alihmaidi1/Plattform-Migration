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

`loadProject` in `src/analysis/project/` holds the compiler options. The reasons for them:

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

`findAppDeclaration` in `src/analysis/express/` does this. It covers
`import express from "express"` and a `const` app. Anything else, such as `require`,
`import * as express` or a `let` app, is unsupported until a fixture covers it. For a named import, call `checker.getAliasedSymbol` only when
the symbol has `ts.SymbolFlags.Alias`; on other symbols it throws.

## The supported route

A route is supported when all of these hold:

1. The call is `<app>.<method>(path, handler)` with exactly two arguments, for a method in
   `HTTP_METHODS`. With one argument, `app.get("env")` reads an Express setting. It is not a route and
   needs no diagnostic.
2. It is a statement at the top level of the file that creates the app, and the
   project has only one app.
3. `path` is a string literal of plain segments and `:name` that matches `SUPPORTED_PATH` in
   `read-path.ts`, and no earlier call has the same method and path.
4. `handler` is an inline function or a name that `findFunction` follows to one, not a generator,
   with at most three plain parameters.
5. Its body has only `const`, `if`, calls of functions that compute a value, and `res.json(<value>)`, `res.status(<number>).json(<value>)` or
   a function that gets `res` (`readAnswerCall`),
   and every way through it sends one response. `readStatements` keeps track of that: `open`,
   `sent` or `returned`.
6. The status is from 200 to 599, except 204, 205 and 304, which send no body.
7. `res` resolves to the handler's second parameter. The parameter can have any
   name, so compare symbols, not text.

Everything else that is a call on the app gets a diagnostic: methods outside `HTTP_METHODS`,
`Router()`, and `app.use` except `app.use(express.json())` (`isBodyParser`) and functions of the project
(`readAppUse`). Middleware matters even when the route itself is supported, because
`app.use(...)` can change every response. `src/analysis/interference/` therefore rejects
a route or middleware that earlier unsupported code may affect (D-011). `app.listen` is expected and ignored.

`readMiddleware` reads a function that ends with a response or `next()`, on a route and in `app.use`.
`reject-middleware.ts` and `place-middleware.ts` decide where it runs among the routes.

## Follow a function into its file

`findFunction` in `src/analysis/handlers/` goes from a name to the function, through imports, exports
of other files and `import * as`. `readFunction` then reads its steps.

- Only a function at the top level of a file counts, in `project.files`. A `let`, a member of any object other than an
  `import * as`
  and the result of a call are not followed, because their value can change.
- A function is written once for all its callers, so its parameters have to allow for everything
  that any call gives them. `collectRoutes` reads the routes again until that is so.
- A problem inside the function is reported at the route that needs it, with the place as `cause`
  (`requiredBy`). The user then sees which routes are lost, and why.
- `ArgumentRole` says which parameters are the `req` and the `res` of the caller. They have to be the same ones in every call.
- `known` remembers each function that was read. Without it, functions that call each other in a
  long chain take exponential time.

## Follow a name to a list

`findListDeclaration` in `src/analysis/lists/` goes from a name to `const students = [...]`, and `readList` reads its items.
Both parts are needed before a list counts:

- Every item is an object of literals. Read them from the code, not from the TypeScript type, which may be wrong.
- `findUseOutsideRoutes` follows every use of the list up to the code that runs it. Only the function of a
  route may use it, directly or through functions with a name.

Routes also decide what the fields of a list are. `addWrite` remembers what each piece of code writes, and
`readRoutes` reads all routes again until nothing new comes in. So never keep a `ListModel` from one round to the next.
`readChange` in `src/analysis/handlers/` reads the statements that change data. A name can get another value only where
`isChangeable` says so: an imported name or a `const` fails in JavaScript.

The project is parsed without the types of JavaScript itself, so a name such as `Number` has no
declaration. `isGlobal` tells it from a function of the project with that name.

## Evaluate literals explicitly

`readValue` in `src/analysis/handlers/` goes through the `ts.is*` guards of each kind of literal
and returns a `Result`:

- Report the exact node that failed, so the diagnostic points at
  `Date.now()` and not at the whole route.
- Never evaluate source code with `eval`, `vm` or `import`.
- Reject the key `__proto__`, which sets the prototype, and a number that becomes
  `Infinity`, which `JSON.stringify` writes as `null`.
- `undefined` is not JSON. `res.json({ a: undefined })` drops the key, so treat
  it as unsupported and do not map it to `null`.
- `readOperand` follows a `const` of the function to the value behind it. It compares symbols, so an
  `other.params.id` is not taken for one of the request.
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
| `as`, `satisfies`, `!` and `<X>` | `(app as Express).get(...)`, `req.query.q as string` | Read around a value or condition, else reported |
| Name in brackets | `app["get"](...)`, `{ ["a"]: 1 }` | Reported, but `req.params["id"]` is read |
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
if (!SUPPORTED_PATH.test(node.text)) return failure(reportPathPattern(node));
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
