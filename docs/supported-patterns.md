# Supported patterns

Everything that is not converted is reported with its file and line.

| Source pattern | Since | Result | Fixture |
| --- | --- | --- | --- |
| `app.get("/path", handler)` whose handler only calls `res.json(<literal>)` | V0.1 | Converted | `hello-api` |
| The same with `res.status(<literal>).json(<literal>)`, status 200 to 599 | V0.1 | Converted | `hello-api` |
| Parameters in the path, such as `/students/:id`, and `req.params.id` | V0.2 | Converted | `hello-api`, `tests/e2e/request-values.ts` |
| `req.query.name` in a response or condition | V0.2 | Converted | `tests/e2e/request-values.ts` |
| `app.use(express.json())` above all routes, and `req.body` and its fields | V0.2 | Converted | `tests/e2e/body-values.ts` |
| The same as a [class for the body](#classes-for-request-bodies), when the code shows the type of each field | V0.3 | Converted | `student-crud`, `tests/e2e/dto-values.ts` |
| `if` and `else` with the [conditions](#conditions-and-values) below | V0.2 | Converted | `tests/e2e/request-values.ts` |
| A handler in a function of its own, in any TypeScript file of the project | V0.2 | Converted | `tests/e2e/project-functions.ts` |
| A call of a [function that computes a value](#functions) | V0.2 | Converted | `tests/e2e/project-functions.ts` |
| [Lists of records in memory](#lists-in-memory): sending, searching and counting them | V0.2 | Converted | `student-crud`, `tests/e2e/list-values.ts` |
| [Changing these lists](#changing-lists), and a number for new IDs | V0.2 | Converted | `student-crud`, `tests/e2e/change-values.ts` |
| `res.status(204).send()`, `res.status(204).end()` and `res.sendStatus(204)` | V0.2 | Converted | `student-crud` |
| `Number(text)`, `+text`, `parseInt(text, 10)` and `isNaN(number)` | V0.2 | Converted | `tests/e2e/list-values.ts` |
| [Own middleware](#middleware) on a route, such as `app.post("/students", validate, create)` | V0.2 | Converted | `tests/e2e/middleware-values.ts` |
| `app.use(check)` and `app.use("/admin", check)` with functions of the project | V0.2 | Converted | `tests/e2e/middleware-values.ts` |
| All of these with `app.post`, `app.put`, `app.patch` and `app.delete` | V0.2 | Converted | `hello-api` for POST, `tests/e2e/hard-values.ts` for all |

The app must be `const app = express()` with `import express from "express"`, and
the route a statement at the top level of the same file. The handler is an inline
function with a block or expression body, or the name of a [function](#functions). No unsupported code may run before the route
and affect it; see [Affected routes](#affected-routes). A literal is a string, number, boolean,
`null`, array or object made only of literals.

### Conditions and values

- A condition checks a value of `req.params`, `req.query`, `req.body`, a parameter or a function alone, or compares it through `===` and
  `!==` with a text, a number, `true`, `false`, `undefined`, `null` or another such value. `!`, `&&`, `||` and
  `typeof value === "string"` work too, also with `"number"`, `"boolean"` and `"undefined"`.
- A value of the path or the query is never a number, `true` or `null`. Such a comparison is reported.
- A response holds literals, these values, and template texts such as `` `Hello, ${req.params.name}!` ``.
- A `const` inside the handler may hold any of them, also as `const { id } = req.params`.
- Every way through the handler has to send one response.
- A response can hold a condition that is true or false, such as `{ isTop: req.params.id === "1" }`.

### Request bodies

- Only `app.use(express.json())` counts: without options, without a path, at the top level, and above
  the routes. It may stand there more than once.
- `req.body.name`, `req.body["name"]`, `req.body?.name`, `const { name } = req.body` and fields of fields work. The
  whole body can be a field or an item of a response, or be given to a function.
- For a body without a [class](#classes-for-request-bodies), nothing is checked that the source does not check. A name can
  arrive as a number or a list.
- When a request sends no JSON, `req.body` is missing in Express 5 and `{}` in Express 4. Then
  `req.body.name` answers 500 in Express 5. The version comes from `package.json`, and is taken for 5 when it is
  not plainly 4. The automatic comparison runs with Express 5. The one with Express 4 was run by hand on 2026-12-24.

### Classes for request bodies

- A body becomes a class such as `DTOs/CreateStudentDto.cs` when the code shows one type for every field that it reads
  (D-039). The report lists these routes with the fields and their types.
- A type is shown by `typeof age === "number"`, by `===` and `!==` with a text, number, `true`, `false` or another value of
  one type, and by a field of a list that the value goes into. Constants and functions are followed.
- The body is read by hand, as in V0.2, when a field shows no type or two, as with `if (!name)` alone, when the code uses
  the whole body, a field of a field, `null` or `req.body?.name`, and when a function in `app.use(...)` reads it.

### Lists in memory

- A list is a `const` or `let` at the top level of a TypeScript file whose array holds only objects of literals. It is
  found through imports like a function.
- `students.find(...)`, `filter`, `findIndex` and `some` take an arrow function with one plain parameter and one
  condition, such as `(student) => student.id === id`. `students.length` works for a list and for the result of `filter`.
- `student.name` and `student?.name` read a field that at least one item has at the start, or gets from a route.
- An item that was found can be the whole response after a check such as `if (!student) return ...`.
- `===` compares a number with a number. `student.id === req.params.id` compares a number with a text, which is
  never equal, so it is reported
  where both types are certain.
- A list is reported when code outside of the routes uses it, such as `seed(students)` or a timer, because
  that code may change it.
- A route that changes a list in another way than below is reported and left out. The other routes then never see
  its change.

### Changing lists

- `students.push(student)` adds an object whose fields are written one by one, directly or through a `const`, or an
  item of the same list. Its fields hold literals, values of the request, texts, answers, `nextId++` and
  `students.length + 1`.
- `students.splice(index, 1)` removes one item, and `const [removed] = ...` or `...splice(index, 1)[0]` gives it.
- `student.name = value` changes a field, also one that no item had before.
- `students[index] = student` replaces an item when `index` is a `const` from `findIndex` on the same list.
- `students = students.filter(...)` works in the file of the list, when it is a `let`.
- `let nextId = 4` or `let nextId = students.length + 1` at the top level is a number that `nextId++`, `++nextId` and
  `nextId += 1` count up. Code outside of the routes may not use it.
- `students[students.length - 1]` gives an item by its place, when the place is worked out and no number in the code.
- A function of the project may do all of this, and may stand alone as a statement, such as `removeStudent(id);`.
- A list may be empty at the start when it has a type, such as `const students: Student[] = []`, and a route adds items.
- A field gets the type of everything that the routes write into it. Without a check such as
  `typeof name === "string"`, a value of the body can be anything, and the field becomes an `object`.

### Functions

- A function is `function f() {}`, `const f = () => {}` or an `export default` at the top level of a
  TypeScript file. It is found through `import { f }`, a renamed or default import, `import * as rules`
  with `rules.f`, exports through other files, and the aliases of `tsconfig.json`.
- A function that a handler calls may use `const`, `if`, its parameters and other such functions. It
  gives back a JSON value, a condition, `null` or nothing.
- It gets one value for each parameter: `req`, a text or number, a value of `req.params`, `req.query` or `req.body`, a list or its item, or
  the result of another function.
- `if (result)` works for a text, an object, `null`, a missing value, and for true or false alone.

### Functions that get `res`

- A function such as `sendNotFound(res)` may do everything that a handler may, and has to send a response in every
  case. It may call others in the same way.
- Its call stands alone, as in `sendNotFound(res);`, or behind `return`. It works in handlers and in middleware.
- `req` and `res` may be any of its parameters, but the same ones in every call. As middleware, it may have no others
  than `next`.
- The others get what every function gets, and also a list, an object, or a text with values in it, such as
  `sendOk(res, { student }, 201)`.
- `res.status(status)` works for a parameter when every call gives it a number from 200 to 599 that stands in the
  code, except 204, 205 and 304. One other call makes the tool report every route that uses the function.
- `req.params.id` in such a function works for a route whose path has `:id`. For any other route it is reported.

### Middleware

- A middleware is an inline function or a [function](#functions) of the project with `req`, `res` and usually `next`.
  Every way through it ends with a response or with `next()`. It may use everything that a handler may.
- One route or one `app.use(...)` may name several, which run in their order.
- `app.use(...)` stands at the top level of the file of the app. Its path is plain text such as `/admin`, and covers
  everything below it as well.
- Above all routes it runs for every request. Between routes it runs for the routes below it, and
  for requests that no route answers. Below all routes it is the usual answer for an unknown path.
- `req.params.id` works on a route whose path has `:id`. In `app.use(...)` it is empty in Express, so it is reported.
- Above `app.use(express.json())` there is no `req.body`, so reading it there is reported.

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
| A handler that does more than send a response and change a list, such as `Object.assign(student, req.body)` or `console.log(id)` | `unsupported-route-handler` | V0.3 for `console.log`, V0.4 for `Object.assign` |
| Other changes of a list: a new item with a spread such as `{ id, ...req.body }`, a clock or a random ID, `pop`, `sort`, several items at once, or `students.length = 0` | `unsupported-list`, `unsupported-response-body` or `unsupported-route-handler` | V0.4 for a spread and `sort` |
| A handler that is a member of an object or class, or the result of a call, such as `students.get` of `const students = { get }` or `wrap(get)` | `unsupported-route-handler` | V0.5 for classes |
| A list that is empty and gets no items from a route, holds anything else than objects of literals, or has a field that is `null` in one item and missing in another, also through a route | `unsupported-list` | Not planned |
| A list that code outside of the routes uses | `unsupported-list` | Not planned |
| Other uses of a list, such as `map`, `sort`, `students[0]`, or a search with two parameters, a parameter such as `({ id })` or a function by its name | `unsupported-list`, or the code of the part | V0.4 for `map` and `sort` |
| A function that gets `res` and does not always answer, such as `if (!validate(req, res)) return;`, or whose result is used | `unsupported-function`, or the code of the part | Not planned |
| A function that gets `next`, `null`, `true` or `false`, or without `res` an object, a list or a text with values in it that is written in the call | `unsupported-function` | Not planned |
| A function that is `async`, calls itself, or has a default or another number of values than parameters | `unsupported-function` | V0.6 for `async` |
| A function that calculates, uses a variable from outside, or does anything else than the [list above](#functions) | `unsupported-function`, or the code of the part, such as `unsupported-route-handler` for a condition | V0.4 for calculations |
| A function in a JavaScript file | `unsupported-function` | Not planned |
| Middleware that does more than answer or call `next()`, such as `next(error)`, `next("route")`, `req.user = user`, `res.set(...)`, reading a header, or `console.log(...)` | `unsupported-route-handler` on a route, `unsupported-middleware` in `app.use` | V0.3 for `console.log`, V0.4 for headers, V0.7 for `next(error)`, V1.6 for a changed response |
| Middleware that a call makes, such as `requireRole("admin")`, or a list of functions | The same | Not planned |
| `next()` in the last function of a route | `unsupported-route-handler` | Not planned |
| `app.use("/students/top", check)` below another route and above `/students/:id`, of which it covers only a part | `unsupported-middleware` | Not planned |
| Another value in a response, such as `Date.now()`, a spread such as `{ ...req.body }`, and a value of the query or the body as the whole response | `unsupported-response-body` | V0.4 for a spread |
| Other conditions, such as `==`, `<`, `Array.isArray(value)` and `typeof value === "object"`, and defaults through `\|\|` or `??` | `unsupported-route-handler` or `unsupported-response-body` | V0.4 for `<`, `>`, `??` and `\|\|` |
| A computed status, 205 and 304, `res.status(204).json(...)`, and other answers without a body, such as `res.status(404).send()` | `unsupported-response-status` | Not planned |
| `express.json()` with options, a path or a name of its own, and other parsers | `unsupported-middleware` | V0.8 |
| `req.body` without a supported `app.use(express.json())`, and a route above that call | `unsupported-request-body` | Not planned |
| Any other `app.use(...)` | `unsupported-middleware` | V0.3 for routers, V0.7 for error handlers, V0.8 for libraries |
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

## The inventory

When a project is written, the report ends with every part of the source and its result (D-034).

| Result | Which parts |
| --- | --- |
| Converted | What stands in the new project, and what every generated project does itself: `express()`, `app.use(express.json())` and `app.listen(...)` |
| Not converted | Code that runs when the app starts, or that such code or a route uses, such as `startJob()`, `setInterval(...)`, a class, or `const PORT = 3000`. The new project does not have it. V0.7 converts jobs such as `startJob()` |
| Not used | A file that the app never loads, and a function, class or value that nothing uses |

- A part is a function, class, `enum` or variable at the top level of a file, or any other statement there. A JavaScript
  file or one with a syntax error is one part, and so is a file that is not used.
- Types, exports of names and imports, also through `require`, are no parts, except an import of a package for its effect, such as `import "dotenv/config"`.
- The app starts at the file that creates it and at every file that loads that one, such as `server.ts`. A test, which is
  a `.test.` or `.spec.` file or stands in a folder `test`, `tests` or `__tests__`, does not start it.
- Code in the function that `app.listen` calls is listed, except messages through `console`. The port is not
  carried over.
- A route or `app.use` that a problem of the report is about is counted, but not listed again.
- "Not used" means that no name leads to the code. A file that is only started by hand or by a script of `package.json`,
  such as `seed.ts`, is not used by the app. When a file loads others through a computed name, all files count as loaded.

## Affected routes

A supported route is not converted when unsupported code may run before it and answer
first or change its response (D-011). Each cause is reported too, at its own line.

| Earlier code | Affects |
| --- | --- |
| `app.use(fn)` that is not converted | Every later route |
| `app.use("/admin", fn)` that is not converted | Later routes at `/admin` and below it |
| An unsupported `app.get("/users/:id", ...)` and other patterns | Later routes of the same method that match some of the same requests |
| `app.param("id", ...)`, also below the routes | Every route with `:id` |
| `app.all("/a", ...)` and `app.route("/a")` | A later route `/a` |
| `app.del("/a", ...)`, the other name of `app.delete` in Express 4 | A later DELETE route `/a` |
| Passing the app on, such as `createServer(app)` and `app.post("/a", login(app))`, or the result of a call on the app, and chained calls | Every later route |
| Mounting or calling the app, such as `root.use("/api", app)`, changes to `express.response`, `app.response` or an imported `response`, and passing `express` itself on | Every route |

An own `app.use("/admin", fn)` is not converted either when such code covers all of `/admin`, such as
`app.use(passport.initialize())` above it. It then affects the later routes itself. Code for
only a part of its path does not stop it, such as one unsupported route: the report names that code, and
in the new project the middleware answers its requests.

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
- A function that reads a field of its parameter is reported when its first call in the project gives it
  a text, a number or a query value, even when a later call gives it a value of the body.
- A result that may be missing can be a whole response only after an `if` on the constant that holds it. After
  `if (result.name)` or for a number or `true`, it is still reported.
- `===` between two parameters is reported when both may get a number from a text and other values too, because
  NaN equals nothing in JavaScript.
- `parseInt(text)` without the 10 is reported, because it reads `0x10` in another way.
- Harmless middleware stops the conversion of later routes like any other middleware. Only
  `app.use(express.json())` (D-021) and functions of the project that are converted (D-032) do not.
- In a project whose middleware above `app.use(express.json())` uses a list or a counter, a client that sends its
  body slowly holds up the other requests until it is done. Express answers them in the meantime.
- After `students[-1] = student`, which `findIndex` allows when it finds nothing, JavaScript reads that item again with
  `students[-1]`. The generated project finds none there. No list or search shows it in either.
- `students[index] = student` answers 500 when the list lost several items after `findIndex`, so that `index` lies far
  behind its end. JavaScript leaves a gap there.
- A constant that is neither true nor false and depends on a list, such as `const known = student && student.name`, is
  reported, because a later change of the list must not change it.
- A field with the name of a method, such as `req.body.filter`, is that method in Express when the
  request sends a list or a text. The generated project takes it for missing. Names that every object
  has, such as `toString`, are reported.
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

### For a body with a class

The report lists the routes. D-036 accepts the first four, and D-039 proposes the others.

| Request | Express | Generated project |
| --- | --- | --- |
| A wrong type, such as `"age": "22"` | What the code does with it | 400 with the message of ASP.NET Core |
| `"email": null` | `null` in the answer | The field is left out |
| `NAME` instead of `name` | Another field | The same field, unless a class or list of the project has both |
| No JSON | 500, or with Express 4 what the code does without any field | 415 |
| `null` for a field that the code tells from a missing one, such as `price !== undefined` | The branch for a field that was sent | The branch for a missing field |
| An empty body, `[]`, or JSON that is no object | What the code does without any field, or 500 | 400 with the message of ASP.NET Core |
| A content type such as `application/vnd.api+json` | As if no JSON was sent | Read as JSON |
| A body that does not fit, on a route that would answer 403 or 404 first | 403 or 404 | 400 |
| Half of a surrogate pair, such as `"\ud800"` | Accepted | 400 |
| Broken JSON on a route that reads no body or an unknown path, when all bodies have classes | 400 | The usual answer, or 404 |
| A body above 100 KB, when all bodies have classes | 413 | Accepted, up to 30 MB |
| Broken JSON or an unknown charset on a route with a class, when all bodies have classes | The status with a page | The same status with the message of ASP.NET Core |
| A broken gzip body, or an unknown `Content-Encoding`, when all bodies have classes | 400, or 415 | 500, or read as it is |

### Everywhere

Known, and not reported by the tool. None of them has a decision yet. The slices of V0.3 add the differences that D-036
accepts, each when the output changes. The rows about bodies hold for those without a class.

| Case | Express | Generated project |
| --- | --- | --- |
| `HEAD` on a converted GET route | 200 | 404, or the answer of a middleware that stands below a route |
| `OPTIONS` on a converted route | 200 with the methods of the path | 404 |
| Unknown route, or a method that the path does not have | 404 with an HTML body | 404 with an empty body |
| `ETag` header and `If-None-Match` | Sent, and answered with 304 | Not sent, always the full response |
| Plain letters written as codes in a path, such as `/%68ello` for `/hello` | No route matches, and no middleware with that path | Both match |
| An encoded slash in a path value, such as `/students/a%2Fb` | `a/b` | `a%2Fb` |
| A path value with a broken code, such as `%zz` or `%ff` | 400 | The text as it was sent |
| A path value `%00`, `.` or `..` | Accepted | 400 for `%00`, 404 for the dots |
| A query value with bytes that are not UTF-8, such as `%ff` | Express 5 sends `\ufffd` | The text as it was sent |
| More than 1000 query values | Express reads the first 1000 | All are read |
| An error in a request body, such as broken JSON | The status with an HTML body | The same status with an empty body |
| A body with more than 1000 levels, or with half of a surrogate pair such as `\ud800` | Accepted | 400 for the levels, `\ufffd` for the half |
| A body that is packed with `br`, with Express 4 | 415 | Read, as with Express 5 |
| A content type with an unfinished end, such as `application/json;`, with Express 4 | Not read as JSON | Read, as with Express 5 |
| A body that is packed with `zstd`, with Express 5 | Read when Node.js can unpack it | 415 |
| An object of the body with its own field `toString`, inside a text | 500 | `[object Object]` |
| Order of the fields in a response with a value of the query or the body, or with a result that can be missing | As written | These fields stand last |
| Order of the fields in an item of a list whose items name them in another order | As written | The order in which the fields first appear in the list |
| `?q[]=1` and `?q[x]=1` with Express 4 | A list or an object | Missing, as with Express 5 |
| `X-Powered-By` header | `Express` | Not sent |
| Port | Set by the source code | 5000, or set with `--urls` |
