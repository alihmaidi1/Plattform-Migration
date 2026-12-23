# Status

Updated: 2026-12-23
Release in progress: [V0.1](spec/releases/v0.1.md)

## Works now

- The analysis reads direct GET routes with a static JSON response from the
  `hello-api` fixture and reports every other route with its file and line. See
  [supported patterns](supported-patterns.md). No command runs it yet.
- A file that loads the whole module of the app, such as with `require("./app")`, is
  reported, because routes added there are not read. The cases that are still missed
  are in the [known limitations](supported-patterns.md#known-limitations-of-the-analysis).
- A route that earlier unsupported code may affect, such as one after `app.use(...)`, is
  reported and not read (D-011).
- Imports through the aliases of `tsconfig.json`, such as `@/app`, are followed, and an
  import of a project file that does not exist is reported.
- The `migration` command starts and prints its help and version. It has no
  `convert` command yet, so nothing is converted.
- Every pull request is type checked, linted, tested and built on Node.js 22 and
  26. Linting covers code rules, module boundaries and formatting (D-006).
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

1. Second V0.1 slice: add `migration convert`, generate the C# project, build it
   and compare responses. The `aspnet-generation` skill describes the output.

Skills, agents and rules that are still missing, and when each one is due, are in
[D-007](decisions.md). Add them when due, without asking. `release-check` must
include the skill review of D-010.

## Open questions

- None.
