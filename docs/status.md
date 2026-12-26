# Status

Updated: 2026-12-26
Latest release: V0.1, version 0.1.0, the command line alone, on GitHub and npm. Next: V0.2, not started.
On `main` and not released: all four commands can be typed

## Works now

- `fmigration --version` and `fmigration --help`. Without anything after its name, the tool shows the help. `tests/cli/` starts the
  built command to prove it.
- An older Node.js than the promised one gets a message with both versions, and exit code 1. The tests
  pretend to be an older version. Node.js 16.20 and 18.20 were tried by hand on Linux.
- One place, `src/cli/show-outcome.ts`, shows the results and errors and gives the exit code of D-041. An error says what
  is wrong, with the values, and gives the next step. The word `Error:` is red at a terminal, and never in a file or with `NO_COLOR`.
- A command that is written wrong runs nothing, gets help and ends with 2. The built command proves it for an unknown command or option,
  a missing folder and too many folders. Several suggestions are tested in `tests/cli/run-command.test.ts` with options that exist only there.
- `fmigration scan <folder>` says whether the folder is an Express project written in TypeScript, and shows both versions as `package.json`
  writes them. Otherwise it gives the reason, the full path and exit code 1: a missing folder, a file, no `package.json`, a broken one, no
  `express`, no TypeScript, or no permission. `tests/engine/` proves each case without a command line, and that the project stays unchanged.
- `fmigration describe <folder>`, `plan <folder>` and `convert <folder> <output>` can be typed and have their own help (D-051). Their work is not built:
  they check the folder as `scan` does, say that they are not ready, write nothing and end with 1. `tests/cli/` and `tests/engine/` prove it.
- `scan` was tried on both trial projects of the [roadmap](roadmap.md): Express `~4.18.1` with TypeScript `~5.2.2`, and `^4.18.2` with `^4.9.4`.
- Ctrl+C stops `scan` at once with `Stopped. Nothing was written.` and code 130, even while the disk does not answer, because the engine runs in a
  process of its own (D-048). `tests/cli/ending.test.ts` stops the built command on Linux and Windows.
- A fault of the tool gets a message that it is not the user's mistake, with the page to report it, and code 1. `--debug` after `scan` adds the
  technical details.
- A reader that closes the output early is no error. An output that cannot be written, such as on a full disk, is one, with code 1.
- The base (D-040): the checks run on Node.js 22.13 and 26 on Linux, and on Node.js 26 on Windows, for every pull request.
- `npm run lint` refuses an import between layers that D-042 does not allow, a framework named in a shared rule, and
  a word of a trial project under `src/` (D-044). `tests/architecture/` proves each of these.
- The old tool is complete on the branch `old-tool`.
- The package for npm is made, installed and started by `tests/package/` on Linux and Windows, in a folder with a space and Arabic
  letters, and it scans such folders. It holds the built command, the README, the changelog and the licence, and no tests or documents.
- `npm install -g fmigration` installs 0.1.0. That was tried with the version from npm on Windows and Linux. On Linux it also scanned both trial
  projects, and its files are the same as those built from the tag.

## Known gaps

- `convert` does not look at its output folder yet, not even when it is the project itself. It writes nothing, so nothing can be lost. V0.11 has to
  check it before it writes.
- An empty folder, such as from an unset variable in a script, gets the message of a missing one. For `convert` it does not say which of the two.
- 0.1.0 on npm knows only `scan`, and the version on `main` has the same number until the next release.
- `scan` looks only at `package.json` and for a `tsconfig.json`. A project in JavaScript that has one of these for its tools
  counts as TypeScript until V0.2 reads the files. A TypeScript project that has neither, such as a part of a monorepo with both in the root,
  is refused, and the message says what was looked for.
- The message for a folder or file without permission is proven on Linux only. The account of the checks on Windows may read everything.
- A monorepo is not searched. The folder of the Express part has to be given.
- A command that also asks for the help or the version gets that, with code 0, and hears nothing about the mistake. Examples are
  `fmigration scna --help` and `fmigration -verson`, which Commander reads as `-v`. No command runs in these cases.
- `scan` ends in a moment, so Ctrl+C can hardly be tried by hand, except on a drive that does not answer. The test holds the engine still.
- Ctrl+C in the first moment, before the engine is started, ends the tool without a message.
- The message for an output that cannot be written is proven on Linux only.
- `npm test` installs the package, so it may need a connection to npm.
- On Windows the installed command is tested in `cmd`, not in PowerShell. Ctrl+C is tested on the command itself, not on the small script that npm
  puts in front of it.

## Next

V0.2, a map of the whole project. It starts with a review of the project and with Ali's word.

## To decide

| Question | Needed |
| --- | --- |
| The form of the Canonical Model | Before V0.4 |
| The releases after V0.1 | Before V0.2 |

## Skills still due

Write or rewrite each one when its release starts, without asking again:

| Skill | Work | Due |
| --- | --- | --- |
| `typescript-ast` | Rewrite for the new reader | V0.2 |
| `rule-engine` | New | V0.3 |
| `prisma-to-efcore` | New: reading Prisma, then writing EF Core | V0.4 and V0.11 |
| `target-design` | New: proposing the shape of the new project | V0.6 |
| `ai-assist` | New: asking Claude and checking its answer | V0.8 |
| `canonical-model` | Rewrite when its form is agreed | V0.9 at the latest |
| `aspnet-generation` | Rewrite for the new writer | V0.11 |
| `migration-testing` | Add the comparison with Express | V0.13 |
