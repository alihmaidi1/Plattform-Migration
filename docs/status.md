# Status

Updated: 2026-12-24
Latest release: [V0.2](../CHANGELOG.md). Next: [V0.3](spec/releases/v0.3.md), in progress

## Works now

- The analysis reads direct GET, POST, PUT, PATCH and DELETE routes that send JSON, and reports every other route with its file and line. See
  [supported patterns](supported-patterns.md).
- A file that loads the whole module of the app, such as with `require("./app")`, is
  reported, because routes added there are not read. The cases that are still missed
  are in the [known limitations](supported-patterns.md#known-limitations-of-the-analysis).
- A route can use `req.params`, `req.query` and `req.body` in its response and in conditions of an `if` (D-027).
- `app.use(express.json())` is converted. When the code shows the type of every field that it reads, the body becomes a
  DTO class and a parameter of the action, and ASP.NET Core reads it (D-036, D-039). The report lists these routes and
  types. All other bodies are read as Express does, also with values of any type (D-029).
- The function of a route can stand in any TypeScript file of the project, and it can call other
  functions that compute a value. Each source file with such functions becomes one static class in
  `Functions/` (D-028). A problem inside a function is reported at the route, with the place of its cause.
- A list of records at the top level of a file can be sent, searched and counted. Each list gets a class
  for its items in `Models/`, and each file with lists a static class in `Data/` (D-030). `Number(text)`
  and `parseInt(text, 10)` read numbers as JavaScript does.
- Routes can add, change, replace and remove items of such a list, and count up a number for new IDs (D-031).
  `res.status(204).send()` and its other forms answer without a body.
- Functions of the project that answer a request or call `next()` are converted, on a route and with
  `app.use(...)`, above, between and below the routes (D-032).
- Functions that get `req` or `res` from another function, such as `sendNotFound(res)`, are converted when they
  always answer or only compute a value (D-033).
- An inventory gives every file, function, class, value and line that runs at the start one result: converted, not
  converted, or not used (D-034).
- A route that an earlier one hides, or for which ASP.NET Core would choose another order than Express,
  is reported.
- In the generated project, a method that a known path does not have answers 404, as in Express
  (D-023).
- A route that earlier unsupported code may affect, such as one after `app.use(cors())`, is
  reported and not read (D-011).
- Imports through the aliases of `tsconfig.json`, such as `@/app`, are followed, and an
  import of a project file that does not exist is reported.
- `migration convert <source> <output>` writes an ASP.NET Core project with a controller
  for each first path segment (D-009) and prints the converted routes and the problems.
- Comments directly above a converted route are copied to its action. The report lists the
  comments inside the route or behind it (D-015).
- An array in a response that would make a line longer than 100 characters gets a line for each item.
- Line endings, a byte order mark and indentation of the source do not change the result.
- It never writes to the source and never overwrites a file. Without a route to convert,
  it writes nothing and ends with exit code 1.
- When writing fails halfway, the files of that run are removed again. Empty folders stay.
- A fault of the tool ends with exit code 2 (D-014). When a file cannot be parsed because of
  it, the error names the file.
- `npm run test:e2e` also runs the built command as its own program. It builds the generated
  projects without warnings, checks their layout with `dotnet format`, and compares status,
  content type and JSON with Express, for `hello-api` and `student-crud`, for an app of unusual names and
  values, for one that uses the path and the query, for one with functions in other files, for one that
  reads JSON bodies, for one with lists in memory, for one that changes them, for one with its own middleware,
  for one whose bodies become classes, and for one that gives `req` and `res` to its functions.
- A request may get another answer than from Express only when `tests/e2e/accepted-differences.ts` holds both
  answers (D-037). Any other difference fails.
- A project whose `package.json` names another version of Express than 4 or 5 is reported and not
  converted (D-018).
- Every pull request is type checked, linted, tested, built and compared with
  Express on Node.js 22 and 26 on Linux, and on Node.js 26 on Windows.
  The tests and the command also run on Node.js 22.12, the oldest promised version.
  Linting covers code rules, module boundaries and formatting (D-006).
- When Claude Code is started in this repository, its settings allow the usual npm
  and dotnet commands, block its edit tools on `.env` files and
  `fixtures/hello-api/`, and run the type check and tests after each edit to code.
  Cloud threads of a Claude project ignore these settings, so Claude runs the
  checks itself there.
- The workflow has a job that publishes a version of `package.json` without a tag after a merge
  to `main` (D-020).
- `spec-reviewer` is a read-only agent that compares a change with the
  specification and with the readability rules in `clean-code` (D-008).

## In progress

- V0.3, an output written by the rules of ASP.NET Core (D-036). Slices 1 and 2 of the [plan](roadmap.md#slices-of-v03) are done: the
  decisions, skills and tests, and DTO classes for request bodies. The rest of the output still has the form of V0.2.

## Next

1. Slice 3 of V0.3: values of the path and the query as ASP.NET Core reads them, and a simpler `Program.cs`.
2. Learn from the open source projects that Ali names. See
   [the lessons](open-source-lessons.md).

A stage of its own brings the tool to npm, as a trial after V0.6 and officially with V1.0. See the
[plan](publishing-plan.md) (D-022).

## To decide

- D-039: the differences that DTO classes bring and that the table of D-036 does not name.

## Skills still due

Add each one at its time, without asking (D-007, D-013):

| Skill | Covers | Due |
| --- | --- | --- |
| `prisma-to-efcore` | Prisma schema and queries to EF Core | Start of V0.6 |
| `rule-engine` | Rules, their schema and conflicts | Start of V0.8 |

## Open questions

- A body whose field is only tested with `if (!name)` gets no class, because nothing shows a type. The types that the source
  writes for the body, such as `req.body as CreateStudent`, could show them. They prove nothing about a request, but ASP.NET Core
  would check them.
- A check such as `price !== undefined && typeof price !== "number"` becomes `price is not null && price is null`. It is
  never true: ASP.NET Core refuses a wrong type before, and `null` counts as missing (D-039). A reader may wonder about it.
- The public repository has no licence, so others may not use or change the code. Ali chooses one
  before the trial version on npm at the latest (D-022).
