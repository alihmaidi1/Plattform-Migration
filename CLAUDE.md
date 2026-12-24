# Universal Software Migration Platform

A command line tool that reads an Express.js + TypeScript project and generates
an ASP.NET Core + C# project that does the same, written by the rules of ASP.NET Core (D-036).

**Latest release: V0.2**, a small CRUD API with lists in memory. **Next: V0.3**, an output in
the style of ASP.NET Core and routers, in progress. Scope: `docs/roadmap.md`. Acceptance criteria: `docs/spec/releases/v0.3.md`.

## Start here

1. Read `docs/status.md` for what works, what is next and what is open.
2. Read `docs/roadmap.md` for what belongs to which release (D-025).
3. Read `docs/decisions.md` before choosing a library, version or layout.
4. Open only the specification sections you need. `section 13.3` is in
   `docs/spec/13-*.md`, and the index is `docs/spec/README.md`.

## Rules that always apply

- The source project is read only. Never write to it.
- Report every unsupported pattern with its file and line. Never guess and never
  skip it silently.
- Never overwrite a user's files in the output folder.
- All earlier tests and fixtures pass before a new capability is added. Never
  delete, skip or loosen a test to get there.
- The target framework's own rules decide how the output is written. Routes, the shape of the answers and the developer's
  checks stay as in the source. Any other difference from Express is one that D-036 accepts, or a bug.
- Detect code through the TypeScript Compiler API, never with text matching.
- Build only what the current release needs. If a request belongs to a later
  release, name that release and ask first.
- The invariants in section 26 are settled. Report a conflict with them instead
  of working around it.
- Do not claim that something works unless a test or a command showed it. Say
  what was not run.

## Skills

| When | Skill |
| --- | --- |
| Starting or resuming a feature | `feature-slice` |
| Deciding where code goes | `engine-architecture` |
| Choosing a structure, principle or design pattern | `design-principles` |
| Writing or refactoring code | `clean-code` |
| Changing the model in `src/models/` | `canonical-model` |
| Reading Express source | `typescript-ast` |
| Generating C# | `aspnet-generation` |
| Changing what the command prints or how it ends | `cli-behavior` |
| Writing tests or fixtures | `migration-testing` |
| Adding or updating a package | `dependency-management` |
| Changing the checks on GitHub | `ci-cd` |
| Finishing work or making a decision | `project-docs` |
| Preparing or publishing a release | `release-check` |

Do not use the account skills `architecture-patterns`, `ddd-patterns`,
`testing-patterns` or `database-optimization` in this project (D-001).

Before opening a pull request that changes `src/`, `templates/` or `fixtures/`, run
the read-only `spec-reviewer` agent on it and handle its findings.

More skills are planned. `docs/status.md` says when each is due.
When you start or finish a slice or release, add what is due without asking.

## Commands

| Command | Does |
| --- | --- |
| `npm ci` | Installs dependencies; run it first in a fresh clone |
| `npm run typecheck` | Checks types in `src/` and `tests/` |
| `npm run lint` | Runs ESLint, the module boundary check and the format check |
| `npm run format` | Formats code with Prettier |
| `npm test` | Runs all tests that do not need .NET |
| `npm run test:e2e` | Runs the built command, then converts, builds and compares with Express; needs .NET 10 |
| `npx vitest run <file>` | Runs one test file |
| `npm run build` | Compiles `src/` to `dist/` |
| `node dist/cli/index.js` | Runs the built `migration` command |

Run `npm run typecheck`, `npm run lint` and `npm test` yourself before you commit,
and `npm run test:e2e` when `src/`, `templates/` or `fixtures/` changed. GitHub runs them for every pull request.

`.claude/settings.json` works only when Claude Code is started in this
repository. There, a hook also runs the type check and the tests after each Edit
or Write to code. Cloud threads of a Claude project ignore its hooks and
permission rules, so there nothing checks an edit or blocks a change to a `.env`
file or to the approved fixture `fixtures/hello-api/` for you. Do not edit either.

Building generated projects needs the .NET 10 SDK (D-004). If `dotnet` is missing
in a cloud thread, run `apt-get update && apt-get install -y dotnet-sdk-10.0`.

## Working agreements

- One capability per pull request, with its tests and document updates.
- Update `README.md` after every stage, in the same pull request, so that it always
  says what the tool does now.
- Write code, documents and commit messages in English. Reply in the language
  the user writes in.
