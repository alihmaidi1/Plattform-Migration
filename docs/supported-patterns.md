# Supported patterns

"Read" means that the analysis extracts the route. No C# is generated yet.

| Source pattern | Since | Result | Fixture |
| --- | --- | --- | --- |
| `app.get("/path", handler)` whose handler only calls `res.json(<literal>)` | V0.1 | Read | `hello-api` |
| The same with `res.status(<literal>).json(<literal>)`, status 200 to 599 | V0.1 | Read | `hello-api` |

The app must be `const app = express()` with `import express from "express"`, and
the route a statement at the top level of the same file. The handler is an inline
function with a block or expression body. A literal is a string, number, boolean,
`null`, array or object made only of literals.

`app.listen(...)` and `app.get("setting")` are expected and are not reported.
Neither is a `require("./app");` or `import("./app");` whose result is not used.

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
| A second GET route for the same path | `duplicate-route` | Not planned |
| Passing the app on, such as `registerRoutes(app)` | `unsupported-app-usage` | Not planned |
| Loading the whole file of the app, such as `require("./app")`, `import("./app")` or `import * as x from "./app"` | `unsupported-app-usage` | Not planned |
| Routers, `require("express")` and other ways to use Express | `unsupported-express-usage` | Not planned |
| Routes in a project with more than one app | `unsupported-multiple-apps` | Not planned |
| A JavaScript file that uses Express or loads the app | `unsupported-source-language` | Not planned |
| A file with a syntax error | `syntax-error` | Not planned |

## Known limitations of the analysis

- A supported route is still read when middleware or an earlier pattern route,
  such as `/:page`, could answer first. The middleware or pattern route is
  reported, but not its effect on the supported route.
- An app imported through a path alias from `tsconfig.json`, such as `@/app`, is
  not recognized, so routes added to it in that file are not reported.
- An app that another file loads through a computed name, such as `require(name)`, or
  through a function other than `require` and `import`, is not recognized either.
- When the app is created in an unsupported way or in a JavaScript file, only that file
  is reported. Routes that other files add to the app are not reported one by one.
- A relative import or `require` of a file that does not exist is not reported.
- Symbolic links, `node_modules` and folders that start with a dot are not read.
