# Status

Updated: 2026-12-26
Latest release: none. Next: V0.1, the command line alone, in progress

## Works now

- `fmigration --version` and `fmigration --help`. Without anything after its name, the tool shows the help. `tests/cli/` starts the
  built command to prove it.
- An older Node.js than the promised one gets a message with both versions, and exit code 1. The tests
  pretend to be an older version. Node.js 16.20 and 18.20 were tried by hand on Linux.
- The base (D-040): the checks run on Node.js 22.13 and 26 on Linux, and on Node.js 26 on Windows, for every pull request.
- `npm run lint` refuses an import between layers that D-042 does not allow, a framework named in a shared rule, and
  a word of a trial project under `src/` (D-044). `tests/architecture/` proves each of these.
- The old tool is complete on the branch `old-tool`.

It is not on npm yet. The README says how to run it from this repository.

## Known gaps

- A command that is written wrong stops with the plain message of Commander and exit code 1. Plan 3 brings code 2 and the next step (D-041).

## Next

The plans of V0.1, one at a time. Ali tries and approves each one before the next starts:

1. Skeleton: `--version` and `--help`. Built, and waits for Ali to try it.
2. One place for messages and exit codes.
3. A command that is written wrong.
4. The first step of `scan`: is this folder a suitable project?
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
