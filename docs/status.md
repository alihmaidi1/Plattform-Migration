# Status

Updated: 2026-12-23
Latest release: [V0.1](../CHANGELOG.md). Next: [V0.2](spec/releases/v0.2.md), not started

## Works now

- The analysis reads direct GET routes with a static JSON response from the
  `hello-api` fixture and reports every other route with its file and line. See
  [supported patterns](supported-patterns.md).
- A file that loads the whole module of the app, such as with `require("./app")`, is
  reported, because routes added there are not read. The cases that are still missed
  are in the [known limitations](supported-patterns.md#known-limitations-of-the-analysis).
- A route that earlier unsupported code may affect, such as one after `app.use(...)`, is
  reported and not read (D-011).
- Imports through the aliases of `tsconfig.json`, such as `@/app`, are followed, and an
  import of a project file that does not exist is reported.
- `migration convert <source> <output>` writes an ASP.NET Core project with a controller
  for each first path segment (D-009) and prints the converted routes and the problems.
- Comments directly above a converted route are copied to its action. The report lists the
  comments inside the route or behind it (D-015).
- An array that would make a line longer than 100 characters gets a line for each item.
- Line endings, a byte order mark and indentation of the source do not change the result.
- It never writes to the source and never overwrites a file. Without a route to convert,
  it writes nothing and ends with exit code 1.
- When writing fails halfway, the files of that run are removed again. Empty folders stay.
- A fault of the tool ends with exit code 2 (D-014). When a file cannot be parsed because of
  it, the error names the file.
- `npm run test:e2e` also runs the built command as its own program. It builds the generated
  projects without warnings, checks their layout with `dotnet format`, and compares status,
  content type and JSON with Express, for `hello-api` and for an app of unusual names and
  values.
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
  to `main` (D-020). It has not published a version yet: Ali published V0.1 by hand.
- `spec-reviewer` is a read-only agent that compares a change with the
  specification and with the readability rules in `clean-code` (D-008).

## In progress

- Nothing.

## Next

1. Ali reviews the [roadmap](roadmap.md). The code of V0.2 waits for that.
2. Then start the first [slice of V0.2](roadmap.md#slices-of-v02). The review of the engine and the
   skills before V0.2 is done: no skill is missing, and `aspnet-generation`, `typescript-ast` and
   `migration-testing` grow with the slices that need it.
3. Learn from the open source projects that Ali names. See
   [the lessons](open-source-lessons.md).

A stage of its own brings the tool to npm, as a trial after V0.6 and officially with V1.0. See the
[plan](publishing-plan.md) (D-022).

## To decide during V0.2

The [release](spec/releases/v0.2.md) asks for these, each before the slice that needs it:

- Which form of in-memory storage and which operations on it are supported.
- How IDs are made and compared, and what a missing ID answers.
- What broken JSON and a missing body answer. Express sends an HTML page with 400 or 500. Values of
  another type are accepted (D-023).
- Which forms of `express.json()` count, such as with options, a path or a place after some
  routes (D-021).

## Skills still due

Add each one at its time, without asking (D-007, D-013):

| Skill | Covers | Due |
| --- | --- | --- |
| `canonical-model` | Design and versioning of the behavioral model | Before the second slice of V0.2, if D-025 is accepted. Otherwise the start of V0.4 |
| `prisma-to-efcore` | Prisma schema and queries to EF Core | Start of V0.6 |
| `rule-engine` | Rules, their schema and conflicts | Start of V0.8 |

## Open questions

- The order of the releases (D-025), waiting for Ali. It includes when AI
  starts and how its decisions are checked ([role of AI](roadmap.md#the-role-of-ai)).
- The public repository has no licence, so others may not use or change the code. Ali chooses one
  before the trial version on npm at the latest (D-022).
