# fmigration

A command line tool that will read an Express.js + TypeScript project and write an ASP.NET Core + C# project that does
the same, by the rules of ASP.NET Core.

**The tool started from zero on 2026-12-26 (D-040).** `--help`, `--version` and the folder check of `scan` work. `describe`, `plan` and
`convert` exist, but only say that they are not ready (D-051). **Latest release: 0.1.1**, the command line
alone. The old tool is on the branch `old-tool`. Learn from it, but take no code from it.

## Start here

1. Read `docs/status.md` for what works, what is next and what is open.
2. Read `docs/roadmap.md` for what belongs to which release (D-045).
3. Read `docs/decisions.md` before choosing a library, version or layout.
4. Open only the specification sections you need. `section 13.3` is in `docs/spec/13-*.md`, and the index is
   `docs/spec/README.md`. Its releases and commands are older than the roadmap.

## Rules that always apply

- Ali says when a plan or release starts, and every merge needs Ali's own yes.
- The source project is read only. Never write to it.
- Report everything that is not understood with its file and line. Never guess and never skip it silently.
- Never overwrite a user's files.
- The command line has no logic. Each framework stays in its own layer, and shared rules name none (D-042).
- Never write a word or a rule for one trial project into `src/` (D-044).
- All earlier tests pass before a new capability is added. Never delete, skip or loosen a test to get there.
- Detect code through the TypeScript Compiler API, never with text matching.
- Build only what the current release needs. If a request belongs to a later release, name that release and ask first.
- The invariants in section 26 are settled. Report a conflict with them instead of working around it.
- The form of the Canonical Model is still open. Do not build on one.
- Do not claim that something works unless a test or a command showed it. Say what was not run.

## Skills

| When | Skill |
| --- | --- |
| Starting or resuming a feature | `feature-slice` |
| Deciding where code goes | `engine-architecture` |
| Choosing a structure, principle or design pattern | `design-principles` |
| Writing or refactoring code | `clean-code` |
| Touching the description between source and target | `canonical-model` |
| Reading TypeScript source | `typescript-ast` |
| Planning or writing C# output | `aspnet-generation` |
| Changing what the command prints or how it ends | `cli-behavior` |
| Writing tests or sample projects | `migration-testing` |
| Adding or updating a package | `dependency-management` |
| Changing the checks on GitHub | `ci-cd` |
| Finishing work or making a decision | `project-docs` |
| Preparing or publishing a release | `release-check` |

Do not use the account skills `architecture-patterns`, `ddd-patterns`,
`testing-patterns` or `database-optimization` in this project (D-001).

Before opening a pull request that changes `src/`, run the read-only `spec-reviewer` agent on it and handle its findings.

More skills are planned. `docs/status.md` says when each is due.
When you start or finish a slice or release, add what is due without asking.

## Commands

| Command | Does |
| --- | --- |
| `npm ci` | Installs dependencies; run it first in a fresh clone |
| `npm run build` | Builds the command into `dist/` |
| `npm run typecheck` | Checks types in `src/` and `tests/` |
| `npm run lint` | Runs ESLint, the check of the layers and the format check |
| `npm run format` | Formats code with Prettier |
| `npm test` | Builds the command and runs all tests |
| `npx vitest run <file>` | Builds the command and runs one test file |

Run `npm run typecheck`, `npm run lint` and `npm test` yourself before you commit. GitHub runs them for every pull request.

`.claude/settings.json` works only when Claude Code is started in this
repository. There, a hook also runs the type check and the tests after each Edit
or Write to code. Cloud threads of a Claude project ignore its hooks and
permission rules, so there nothing checks an edit or blocks a change to a `.env`
file for you. Do not edit one.

## Working agreements

- One capability per pull request, with its tests and document updates.
- Update `README.md` after every stage, in the same pull request, so that it always
  says what the tool does now.
- Write code, documents and commit messages in English. Reply in the language
  the user writes in.
