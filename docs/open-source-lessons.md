# Lessons from open source projects

What this project took from others, what waits and what does not fit (D-013). The rules
themselves are in the skills. Read "Waits for a later release" when that release starts.

The four projects below were read for the old tool (D-040). Its code, such as `find-route-test.ts`, is on the branch `old-tool`, and
the numbers under "Tried on this engine" are about that code. A release named here, such as "V0.8, the rule engine", is one of the old
plan: go by the subject and find its release in the [roadmap](roadmap.md).

To add a project: read its architecture and contribution documents, then its core code and
the tools that check it. Try each idea on this engine before writing it down. Take ideas, not
code.

## ESLint

[eslint/eslint](https://github.com/eslint/eslint) at `ba07225` (version 10.17.0), read on
2026-12-23. It is close to this engine: it reads JavaScript as a syntax tree, looks for
patterns and reports them with their line.

### Taken

| Idea in ESLint | Where it is now |
| --- | --- |
| Shared helpers treat `a.b`, `a["b"]`, `a?.b` and TypeScript wrappers as one thing (`lib/rules/utils/ast-utils.js`) | The table of forms in `typescript-ast` |
| `RuleTester` checks the exact number of errors, not only that one exists | "Cases for everything new" in `migration-testing` |
| Every bug fix has a test that fails without it, and a tool shrinks the failing code | "Fixing a bug" in `migration-testing` |
| A fuzzer runs the rules on random code (`tools/eslint-fuzzer.js`) | "Random values" in `migration-testing` |
| Comments next to a check list the exact code that it is for (`lib/rules/no-dupe-keys.js`) | Rule 9 in `clean-code` |

### Already here

- Only the command line layer prints and sets the exit code, and the core does not touch
  the disk.
- Changes are data that one place applies. ESLint does this with fixes, this engine with
  `GeneratedFile`.
- Every problem has a fixed code, and its message is kept apart from the logic.

### Tried on this engine

- About 60 ways to write a route and its response: none was dropped without a report.
- 4,000 random JSON literals: 2,443 were converted, each equal to what JavaScript gives,
  and 1,557 were reported.
- An array nested 2,000 levels deep stopped the run with a stack trace that did not name the
  source file. ESLint adds the file, line and rule to such an error. Here the error now names
  the file.

### Waits for a later release

For V0.8, the rule engine:

- A rule has two parts: data that describes it (id, kind, messages, a schema for its
  options) and the function that does the work. Tools and documents read the data without
  running the rule.
- The options of a rule are checked against its schema before anything runs. The error
  names the rule and the wrong value.
- All rules are tested through one shared tester, which also rejects weak tests, such as a
  repeated case or a missing expected error.
- A command checks that every rule has code, a test, a document and an entry in the list.
- The id of a removed rule stays known and points to its replacement.
- Two changes to the same place are found in one central step, not by each rule.

### Left out

| In ESLint | Why not here |
| --- | --- |
| Rules that listen to events while the tree is walked | Built for hundreds of independent rules. Here the steps have an order and are easier to read as calls |
| Plugins and shared configurations | Section 16 of the specification covers extensions, and no part of V0.1 needs them |
| Files of 1,500 lines and more, such as `linter.js` | Against rules 1 and 6 of `clean-code` |
| Errors that rules throw or push into a shared report object | `Result` shows every failure in the type |
| Comments that switch a rule off | `clean-code` does not allow them in the engine |
| Caching, threads and loading rules on demand | No speed problem has been measured |

## pnpm

[pnpm/pnpm](https://github.com/pnpm/pnpm) at `73379fc`, read on 2026-12-23. It is a package
manager and is now written in Rust, so its code is not a model for this engine. Its value is in
how it keeps a large code base healthy: it has a written philosophy, a review guide and its
own skills in `.agents/skills/`.

### Taken

| Idea in pnpm | Where it is now |
| --- | --- |
| Bugs return when one decision is made in several places (`defect-hotspots`) | "One question, one owner" in `engine-architecture`, and a check in `spec-reviewer` |
| Before a fix, look whether earlier fixes repaired the same thing (`implement-change`) | "Fixing a bug" in `migration-testing` |
| Extend what exists before adding something new (`PHILOSOPHY.md`) | Step 3 of `feature-slice` |
| A `bool` is only for a real yes or no (`CODE_STYLE_GUIDE.md`) | "Types carry the rules" in `clean-code` |
| Catch only the expected error, and name the path in the message (`AGENTS.md`) | Rule 8 in `clean-code` |
| Release notes start with what the user sees, and leave out internal changes and bugs that no release had | "The changelog entry" in `release-check` |
| Text that cannot go out of date (`AGENTS.md`) | "Writing rules" in `project-docs` |

### Already here

- A test never passes silently because a tool is missing.
- Tests use real folders and the real command, not fakes.
- Unsafe input is refused by default. Here an unsupported route is left out and reported.
- One pull request does one thing.

### Tried on this engine

- Writing stops halfway when the disk is full or a file name is too long, such as for a route
  with a segment of 300 characters. The files written before that stayed, and after a full disk
  they blocked the next run as conflicts. pnpm writes to a temporary place first and renames
  at the end. Here the files are removed again, because the output folder may hold files of
  the user.
- No function in `src/` takes a `boolean` that switches its behavior.
- (Solved in V0.2.) One small second owner: `find-route-test.ts` ignores case itself for folders, next to
  `normalizePath`.

### Waits

- **When the history is longer:** a script that finds the files where fixes repeat. There are
  too few fixes to learn from now.
- **First cache or partial analysis:** a test runs the fast way and the full way on the same
  input and compares the results.

### Left out

| In pnpm | Why not here |
| --- | --- |
| More than a hundred small packages | This engine is one package, with folders and checked imports as borders |
| Replacing the disk and the clock in tests through extra type parameters | Real temporary folders are enough, and rule 10 forbids the extra layer |
| Function limit of 40 lines and file limit of 400 lines | Ours are 50 and 300, and the longest file is far below |
| Speed as a core requirement, with benchmarks | No speed problem has been measured |
| A change file for every pull request | One package with one version does not need it |

## oclif

[oclif/core](https://github.com/oclif/core) at `2f53f3b` (version 5.1.18), read on
2026-12-23. It is a library for building command line tools, so it shows what users expect
from one. Ali agreed to what is taken here before it was written.

### Taken

| Idea in oclif | Where it is now |
| --- | --- |
| Errors carry a suggestion and point to the help (`src/errors/`, `src/parser/errors.ts`) | "An error says what to do next" in `cli-behavior` |
| Each kind of failure has an exit code (`src/errors/handle.ts`) | "Exit codes" in `cli-behavior` |
| A closed output is not a failure (`src/command.ts`) | "The reader may leave early" in `cli-behavior` |
| Tests run on Linux and Windows (`.github/workflows/test.yml`) | "Windows" in `migration-testing` |
| Integration tests start the real program | "The built command" in `migration-testing` |

### Already here

- Results go to standard output and errors to standard error.
- Tests capture both outputs and the exit code.

### Waits

- **When a program needs to read the report:** a `--json` option. With it, standard output
  holds only the JSON.
- **When real projects can be converted:** each pull request also runs against other public
  repositories, as oclif does with its plugins.

### Left out

| In oclif | Why not here |
| --- | --- |
| The library itself | Commander is enough for one command |
| Plugins and hooks | Section 16 of the specification covers extensions, and no part of V0.1 needs them |
| A class for each command | Rule 10 of `clean-code`: a function is enough |
| Settings and caches shared by the whole program | Rule 5 of `clean-code`: data goes in and a result comes out |
| Exit codes that each project can configure | Fixed codes are easier to rely on |

## Prettier

[prettier/prettier](https://github.com/prettier/prettier) at `de63a37`, read on 2026-12-23.
It reads code as a syntax tree and writes it again, which is close to how this engine writes
C#. Ali agreed to what is taken here before it was written.

### Taken

| Idea in Prettier | Where it is now |
| --- | --- |
| It stops when a comment was not printed (`src/main/comments/print.js`) | "Comments are not nodes" in `typescript-ast` and in `aspnet-generation` |
| Tests format each file again with other line endings and a byte order mark (`tests/config/format-test/`) | "Changes that must not change the result" in `migration-testing` |
| Formatting the output again changes nothing | `dotnet format --verify-no-changes` in `aspnet-generation` |
| A list stays on one line only while it fits (`src/language-js/print/array.js`) | For the writer of V0.11: break a list that is longer than the line |
| Each change is described with its input and the output before and after (`changelog_unreleased/TEMPLATE.md`) | "Pull requests that change the output" in `project-docs` |

### Already here

- Line endings `\r\n` and `\r` and a byte order mark did not change the output when tried.
- `dotnet format` had nothing to change in the output for the values of `hard-values.ts`.
- A file with a syntax error is reported and not read, although the compiler repairs it.

### Waits

- **When the engine writes C# expressions and not only values:** a small layout step that
  gets the parts of the code and decides where lines break, like the `Doc` commands
  (`commands.md`).
- **When real projects can be converted:** convert them with the engine before and after a
  change, and read the differences.

### Left out

| In Prettier | Why not here |
| --- | --- |
| Languages as plugins | One source and one target language in V0.1 |
| Options for the layout | One form is easier to test, and Prettier itself accepts no new ones |
| Snapshots of the whole output of each test | They are approved without being read. Expected text for a few files, and comparing with Express, shows more |
