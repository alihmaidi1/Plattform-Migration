# Status

Updated: 2026-12-23
Release in progress: [V0.1](spec/releases/v0.1.md)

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
- `spec-reviewer` is a read-only agent that compares a change with the
  specification and with the readability rules in `clean-code` (D-008).

## In progress

- Nothing.

## Next

1. Fix the two gaps at the top of the
   [known limitations](supported-patterns.md#known-limitations-of-the-analysis), found in the
   review of the whole engine. They go against D-011, so they come before the release.
2. Learn from the open source projects that Ali names, so far ESLint, pnpm, oclif and Prettier. See
   [the lessons](open-source-lessons.md).
3. Write the `release-check` skill, go through it, and release V0.1.

Skills, agents and rules that are still missing, and when each one is due, are in
[D-007](decisions.md). Add them when due, without asking. `release-check` must
include the skill review of D-010.

## Open questions

- D-012, the exit codes of `convert`, waits for Ali.
- D-018, what happens when the version of Express is not known, waits for Ali.
