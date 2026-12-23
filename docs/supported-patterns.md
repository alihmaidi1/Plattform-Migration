# Supported patterns

Everything that is not converted is reported with its file and line.

| Source pattern | Since | Result | Fixture |
| --- | --- | --- | --- |
| `app.get("/path", handler)` whose handler only calls `res.json(<literal>)` | V0.1 | Converted | `hello-api` |
| The same with `res.status(<literal>).json(<literal>)`, status 200 to 599 | V0.1 | Converted | `hello-api` |

The app must be `const app = express()` with `import express from "express"`, and
the route a statement at the top level of the same file. The handler is an inline
function with a block or expression body. No unsupported code may run before the route
and affect it; see [Affected routes](#affected-routes). A literal is a string, number, boolean,
`null`, array or object made only of literals.

`app.listen(...)` and `app.get("setting")` are expected and are not reported.
Neither is a `require("./app");` or `import("./app");` whose result is not used.

Comments directly above a converted route are copied to the C# code. Comments inside the
route or behind it are not, and the report lists their file and line (D-015).

## Reported as unsupported

"Not planned" means that no release in the specification names the pattern.

| Source pattern | Diagnostic code | Planned release |
| --- | --- | --- |
| `app.post`, `put`, `patch` and `delete` | `unsupported-http-method` | V0.2 |
| Route parameters | `unsupported-route-path` | V0.2 |
| Pattern characters, regular expressions and computed paths | `unsupported-route-path` | Not planned |
| Named handlers, several handlers, or a handler that does anything else | `unsupported-route-handler` | Not planned |
| A body that is not a literal, such as `Date.now()` | `unsupported-response-body` | Not planned |
| A computed status, or one without a body (204, 205, 304) | `unsupported-response-status` | Not planned |
| `app.use(...)` | `unsupported-middleware` | V1.6 |
| Other calls, such as `app.all`, `app.route` and `app.set` | `unsupported-app-call` | Not planned |
| A route in a function, condition, chain or another file | `unsupported-route-registration` | Not planned |
| A supported route that earlier unsupported code may affect | `affected-route` | Not planned |
| A second GET route for the same path | `duplicate-route` | Not planned |
| Passing the app on, such as `registerRoutes(app)` | `unsupported-app-usage` | Not planned |
| Loading the whole file of the app, such as `require("./app")`, `import("./app")` or `import * as x from "./app"` | `unsupported-app-usage` | Not planned |
| Routers, `require("express")` and other ways to use Express | `unsupported-express-usage` | Not planned |
| A project whose `package.json` names another version of Express than 4 or 5, such as `^3.0.0` | `unsupported-express-version` | Not planned |
| Routes in a project with more than one app | `unsupported-multiple-apps` | Not planned |
| A JavaScript file that uses Express or loads the app | `unsupported-source-language` | Not planned |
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
| `app.get("/users/:id", ...)` and other patterns | Later routes at `/users` and below it |
| `app.all("/a", ...)` and `app.route("/a")` | A later route `/a` |
| Passing the app on, such as `createServer(app)`, and chained calls | Every later route |
| Mounting or calling the app, such as `root.use("/api", app)`, and changes to `express.response` | Every route |

"Later" is the order in the file. Code inside a function may be called at any time, so it
affects every route. Code in another file counts only when the file of the app loads
that file, directly or through others, or loads a file with a computed name.

## Known limitations of the analysis

- An app that is passed on inside a call on the app, or through its result, is not seen, so
  later routes are converted although D-011 says that they must not be. Examples are
  `secure(app.get("/a", handler))`, `app.post("/login", createLogin(app))` and
  `const api = app.set("x", 1)`. The first one gives no report at all.
- A change to `response` that is imported by name, as in `response.json = wrap`, is reported,
  but does not stop the conversion of the routes. The same change to `express.response` does.
- `app.set(...)` and similar settings are reported, but not their effect on routes, such
  as `json replacer` or `case sensitive routing`.
- Harmless middleware, such as `express.json()`, stops the conversion of later routes
  like any other middleware.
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
- Comments that belong to no converted route, such as a licence at the top of a file a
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
| `HEAD` on a converted route | 200 | 405 |
| Another method, such as `POST`, on a converted route | 404 | 405 |
| Unknown route | 404 with an HTML body | 404 with an empty body |
| `ETag` header and `If-None-Match` | Sent, and answered with 304 | Not sent, always the full response |
| `X-Powered-By` header | `Express` | Not sent |
| Port | Set by the source code | 5000, or set with `--urls` |
