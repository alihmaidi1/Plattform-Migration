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
- It never writes to the source and never overwrites a file. Without a route to convert,
  it writes nothing and ends with exit code 1.
- `npm run test:e2e` builds the generated projects without warnings and compares status,
  content type and JSON with Express, for `hello-api` and for an app of unusual names and
  values.
- Every pull request is type checked, linted, tested, built and compared with
  Express on Node.js 22 and 26. Linting covers code rules, module boundaries and formatting (D-006).
- When Claude Code is started in this repository, its settings allow the usual npm
  and dotnet commands, block its edit tools on `.env` files and
  `fixtures/hello-api/`, and run the type check and tests after each edit to code.
  Cloud threads of a Claude project ignore these settings, so Claude runs the
  checks itself there.
- `spec-reviewer` is a read-only agent that compares a change with the
  specification and with the readability rules in `clean-code` (D-008).

## Known gaps

- When writing fails halfway, such as on a full disk or for a file name that is too long,
  the files written so far stay in the output folder.
- An unexpected error while reading, such as for an array nested 2,000 levels deep, does not
  name the source file.
- A mistyped command, such as `migration convrt a b`, is reported as too many arguments.
- A fault of the tool ends with exit code 1, like a mistake of the user (D-014).
- When the reader of the output closes it early, such as `| head`, the command can end with a
  stack trace, although the files are written.
- Pull requests are tested on Linux only, not on Windows.
- Comments of a converted route are neither copied nor reported (D-015).
- An array of plain values is written on one line, however long it is.
- A project on Express 3 is converted without a warning, although only 4 and 5 were compared.
- Node.js 22.12 is promised, but pull requests test only the newest version of 22.
- The linter does not report `as` in `src/`, and two places use it on unchecked data.
- Some facts are written twice: the indent of `Action.cs`, and limits that messages repeat.
- No test covers line endings, a byte order mark or the layout of the generated code.

## In progress

- The known gaps above, after the skills are merged: first those of the command and
  Windows, then those of the generated code, then the rest.

## Next

1. Learn from the open source projects that Ali names, so far ESLint, pnpm, oclif and Prettier. See
   [the lessons](open-source-lessons.md).
2. Write the `release-check` skill, go through it, and release V0.1.

Skills, agents and rules that are still missing, and when each one is due, are in
[D-007](decisions.md). Add them when due, without asking. `release-check` must
include the skill review of D-010.

## Open questions

- D-012, the exit codes of `convert`, waits for Ali.
