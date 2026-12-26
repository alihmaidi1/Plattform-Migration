# Status

Updated: 2026-12-26
Latest release: none. Next: V0.1, the command line alone, in progress

## Works now

- `fmigration --version` and `fmigration --help`. Without anything after its name, the tool shows the help. `tests/cli/` starts the
  built command to prove it.
- An older Node.js than the promised one gets a message with both versions, and exit code 1. The tests
  pretend to be an older version. Node.js 16.20 and 18.20 were tried by hand on Linux.
- One place, `src/cli/show-outcome.ts`, shows the results and errors and gives the exit code of D-041. An error says what
  is wrong, with the values, and gives the next step. The word `Error:` is red at a terminal, and never in a file or with `NO_COLOR`. Code 130
  is ready and tested, but nothing the user does leads to it before plan 5.
- A command that is written wrong runs nothing, gets help and ends with 2. With the built command this holds for an unknown command
  and an unknown option. A suggested command, a missing folder and too many folders are tested in `tests/cli/run-command.test.ts` with commands
  that exist only there, because the tool has none yet. The user sees these cases from plan 4 on.
- The base (D-040): the checks run on Node.js 22.13 and 26 on Linux, and on Node.js 26 on Windows, for every pull request.
- `npm run lint` refuses an import between layers that D-042 does not allow, a framework named in a shared rule, and
  a word of a trial project under `src/` (D-044). `tests/architecture/` proves each of these.
- The old tool is complete on the branch `old-tool`.

It is not on npm yet. The README says how to run it from this repository.

## Known gaps

- Until the first command exists, a wrong command together with a wrong option, such as `fmigration scna --debug`, is told about the option first.
- A command that also asks for the help or the version gets that, with code 0, and hears nothing about the mistake. Examples are
  `fmigration scna --help` and `fmigration -verson`, which Commander reads as `-v`. No command runs in these cases.
- A fault of the tool itself still ends with the technical details of Node.js. Plan 5 brings a message.

## Next

The plans of V0.1, one at a time. Ali tries and approves each one before the next starts:

1. Skeleton: `--version` and `--help`. Done.
2. One place for messages and exit codes. Done.
3. A command that is written wrong. Built, and waits for Ali to try it.
4. The first step of `scan`: is this folder a suitable project? With this first command, `createProgram` loses its own action and the sentence
   "This version has no commands yet.", the case without a parent leaves `report-wrong-command.ts`,
   and the `help` command that Commander adds is turned off (D-041). `fmigration` alone must still show the
   help with code 0.
5. Ctrl+C and faults of the tool.
6. Windows and npm.

## To decide

| Question | Needed |
| --- | --- |
| Licence. MIT is proposed | Before V0.1 is published |
| npm account with two-factor authentication | Before V0.1 is published |
| Package name. `fmigration` is proposed, and was free on 2026-12-26 | Before V0.1 is published |
| Version numbers: the tags `v0.1.0` and `v0.2.0` belong to the old tool, see the [publishing plan](publishing-plan.md) | Before V0.1 is published |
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
