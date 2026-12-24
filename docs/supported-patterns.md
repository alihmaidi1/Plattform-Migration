# Supported patterns

Everything that is not converted is reported with its file and line.

| Source pattern | Since | Result | Fixture |
| --- | --- | --- | --- |
| `app.get("/path", handler)` whose handler only calls `res.json(<literal>)` | V0.1 | Converted | `hello-api` |
| The same with `res.status(<literal>).json(<literal>)`, status 200 to 599 | V0.1 | Converted | `hello-api` |
| Parameters in the path, such as `/students/:id`, and `req.params.id` | V0.2 | Converted | `hello-api`, `tests/e2e/request-values.ts` |
| `req.query.name` in a response or condition | V0.2 | Converted | `tests/e2e/request-values.ts` |
| `if` and `else` with the [conditions](#conditions-and-values) below | V0.2 | Converted | `tests/e2e/request-values.ts` |
| A handler in a function of its own, in any TypeScript file of the project | V0.2 | Converted | `tests/e2e/project-functions.ts` |
| A call of a [function that computes a value](#functions) | V0.2 | Converted | `tests/e2e/project-functions.ts` |
| The same with `app.post`, `app.put`, `app.patch` and `app.delete` | V0.2 | Converted | `hello-api` for POST, `tests/e2e/hard-values.ts` for all |

The app must be `const app = express()` with `import express from "express"`, and
the route a statement at the top level of the same file. The handler is an inline
function with a block or expression body, or the name of a [function](#functions). No unsupported code may run before the route
and affect it; see [Affected routes](#affected-routes). A literal is a string, number, boolean,
`null`, array or object made only of literals.

### Conditions and values

- A condition checks a value of `req.params`, `req.query`, a parameter or a function alone, or compares it through `===` and
  `!==` with a text, `undefined`, `null` or another such value. `typeof value === "string"`, `!`, `&&` and
  `||` work too.
- A response holds literals, these values, and template texts such as `` `Hello, ${req.params.name}!` ``.
- A `const` inside the handler may hold any of them, also as `const { id } = req.params`.
- Every way through the handler has to send one response.
- A response can hold a condition that is true or false, such as `{ isTop: req.params.id === "1" }`.

### Functions

- A function is `function f() {}`, `const f = () => {}` or an `export default` at the top level of a
  TypeScript file. It is found through `import { f }`, a renamed or default import, `import * as rules`
  with `rules.f`, exports through other files, and the aliases of `tsconfig.json`.
- A function that a handler calls may use `const`, `if`, its parameters and other such functions. It
  gives back a JSON value, a condition, `null` or nothing.
- It gets one value for each parameter: a text, a value of `req.params` or `req.query`, or a text that
  another function gives back.
- `if (result)` works for a text, an object, `null`, a missing value, and for true or false alone.

`app.listen(...)` and `app.get("setting")` are expected and are not reported.
Neither is a `require("./app");` or `import("./app");` whose result is not used.

Comments directly above a converted route or function are copied to the C# code. Comments inside
or behind it are not, and the report lists their file and line (D-015).

## Reported as unsupported

The planned release is the first one that supports some documented forms of the pattern, not
every form. It follows the [roadmap](roadmap.md) (D-025). "Not planned" means
that no release there names it.

| Source pattern | Diagnostic code | Planned release |
| --- | --- | --- |
| Optional parameters, parameters that are only a part of a segment, such as `/:id.json`, a repeated name, pattern characters, regular expressions and computed paths | `unsupported-route-path` | Not planned |
| A handler that does more than send a response, such as reading a list in memory | `unsupported-route-handler` | V0.2 |
| A handler that is a member of an object or class, or the result of a call, such as `students.get` of `const students = { get }` or `wrap(get)` | `unsupported-route-handler` | V0.5 for classes |
| A function that gets `req`, `res`, a number or an object, such as `sendNotFound(res)` | `unsupported-function` | V0.2 for `req` and `res` |
| A function that is `async`, calls itself, or has a default or another number of values than parameters | `unsupported-function` | V0.6 for `async` |
| A function that calculates, uses a variable from outside, or does anything else than the [list above](#functions) | `unsupported-function`, or the code of the part, such as `unsupported-route-handler` for a condition | V0.2 for lists in memory, V0.4 for calculations |
| A function in a JavaScript file | `unsupported-function` | Not planned |
| Several handlers | `unsupported-route-handler` | V0.2 for functions of the project |
| Another value in a response, such as a stored record or `Date.now()`, and a query value as the whole response | `unsupported-response-body` | V0.2 for stored records |
| Other conditions, such as `==`, `<` and a comparison with a number, and defaults through `\|\|` or `??` | `unsupported-route-handler` or `unsupported-response-body` | Not planned yet |
| A computed status, or one without a body (204, 205, 304) | `unsupported-response-status` | Not planned |
| `app.use(express.json())` | `unsupported-middleware` | V0.2 (D-021) |
| Any other `app.use(...)` | `unsupported-middleware` | V0.2 for functions of the project, V0.3 for routers, V0.7 for error handlers, V0.8 for libraries |
| Other calls, such as `app.all`, `app.route`, `app.options` and `app.set` | `unsupported-app-call` | Not planned |
| A route in a function, condition, chain or another file | `unsupported-route-registration` | Not planned |
| A supported route that earlier unsupported code may affect | `affected-route` | Not planned |
| A route whose requests an earlier route of the same method already answers, such as `/students/top` after `/students/:id` | `duplicate-route` | Not planned |
| Passing the app on, such as `registerRoutes(app)`, or the result of a call on it, such as `const api = app.set("x", 1)` | `unsupported-app-usage` | Not planned |
| Loading the whole file of the app, such as `require("./app")`, `import("./app")` or `import * as x from "./app"` | `unsupported-app-usage` | Not planned |
| Routers | `unsupported-express-usage` | V0.3 |
| `require("express")` and other ways to use Express | `unsupported-express-usage` | Not planned |
| A project whose `package.json` names another version of Express than 4 or 5, such as `^3.0.0` | `unsupported-express-version` | Not planned |
| Routes in a project with more than one app | `unsupported-multiple-apps` | Not planned |
| A JavaScript file that uses Express or loads the app | `unsupported-source-language` | Not planned |
| A route such as `/m/:id` after `/:a/top`, where ASP.NET Core would choose the later one for `/m/top` | `unsupported-by-target` | Not planned |
| A path that starts with `/~`, text with half of a surrogate pair, or JSON with more than 31 levels | `unsupported-by-target` | Not planned |
| A file with a syntax error | `syntax-error` | Not planned |
| An import of a project file that does not exist, by a relative path or an alias | `unresolved-import` | Not planned |

## Affected routes

A supported route is not converted when unsupported code may run before it and answer
first or change its response (D-011). Each cause is reported too, at its own line.

| Earlier code | Affects |
| --- | --- |
| `app.use(fn)` | Every later route |
| `app.use("/admin", fn)` | Later routes at `/admin` and below it |
| An unsupported `app.get("/users/:id", ...)` and other patterns | Later routes of the same method that match some of the same requests |
| `app.param("id", ...)`, also below the routes | Every route with `:id` |
| `app.all("/a", ...)` and `app.route("/a")` | A later route `/a` |
| `app.del("/a", ...)`, the other name of `app.delete` in Express 4 | A later DELETE route `/a` |
| Passing the app on, such as `createServer(app)` and `app.post("/a", login(app))`, or the result of a call on the app, and chained calls | Every later route |
| Mounting or calling the app, such as `root.use("/api", app)`, changes to `express.response`, `app.response` or an imported `response`, and passing `express` itself on | Every route |

"Later" is the order in the file. Code inside a function may be called at any time, so it
affects every route. Code in another file counts only when the file of the app loads
that file, directly or through others, or loads a file with a computed name.

## Known limitations of the analysis

- A change to Express that is loaded with `require("express")` next to an `import`, or to
  `express.Router` and `express.Route`, is not seen as a change of the converted routes.
- `app.set(...)` and similar settings are reported, but not their effect on routes, such
  as `json replacer`, `case sensitive routing` or `query parser`.
- When two routes use the same function with a comment inside, a handler's comment is listed for each
  route.
- `===` between two values that may both be lists, such as two parameters that get query values, is
  reported, because Express 4 and 5 compare them differently.
- A result that may be missing cannot be a whole response, even after `if (result)`.
- Harmless middleware, such as `express.json()`, stops the conversion of later routes
  like any other middleware. V0.2 changes this for `express.json()` (D-021) and for functions of
  the project.
- Path aliases are read only from `tsconfig.json` in the root of the source folder and
  the files it extends. An app imported through an alias from anywhere else, such as a
  second configuration file or a base configuration in a package that is not installed,
  is not recognized or reported. Nor is an error in `tsconfig.json` itself.
- An unresolved name that may be a package, such as `src/app` with a wrong `baseUrl`, is
  not reported.
- The routes of an app whose file imports a missing file are still read. The missing file
  is reported, but not what it might do to the app.
- An app that another file loads through a computed name, such as `require(name)`, or
  through a function other than `require` and `import`, is not recognized either.
- When the app is created in an unsupported way or in a JavaScript file, only that file
  is reported. Routes that other files add to the app are not reported one by one.
- Comments that belong to no converted route, such as a licence at the top of a file, a
  comment above an empty line, or one between two statements on the same line, are neither copied nor reported.
- Comments for tools, such as `// @ts-ignore`, are left out without a report.
- The version of Express is read only from the `package.json` in the root of the source
  folder. When it is missing there, or is not a plain version, such as `>=3 <4` or `latest`, the
  project is converted as if it used Express 4 or 5.
- Symbolic links, `node_modules` and folders that start with a dot are not read.

## Differences in the generated project

Known, and not reported by the tool. None of them has a decision yet.

| Case | Express | Generated project |
| --- | --- | --- |
| `HEAD` on a converted GET route | 200 | 404 |
| `OPTIONS` on a converted route | 200 with the methods of the path | 404 |
| Unknown route, or a method that the path does not have | 404 with an HTML body | 404 with an empty body |
| `ETag` header and `If-None-Match` | Sent, and answered with 304 | Not sent, always the full response |
| An encoded slash in a path value, such as `/students/a%2Fb` | `a/b` | `a%2Fb` |
| A path value with a broken code, such as `%zz` or `%ff` | 400 | The text as it was sent |
| A path value `%00`, `.` or `..` | Accepted | 400 for `%00`, 404 for the dots |
| A query value with bytes that are not UTF-8, such as `%ff` | Express 5 sends `\ufffd` | The text as it was sent |
| More than 1000 query values | Express reads the first 1000 | All are read |
| Order of the fields in a response with a query value, or with a result that can be missing | As written | These fields stand last |
| `?q[]=1` and `?q[x]=1` with Express 4 | A list or an object | Missing, as with Express 5 |
| `X-Powered-By` header | `Express` | Not sent |
| Port | Set by the source code | 5000, or set with `--urls` |
