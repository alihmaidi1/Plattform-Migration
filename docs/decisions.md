# Decisions

`fmigration` started from zero on 2026-12-26 (D-040). This file holds the decisions that still count: first those that
were kept from the old tool, then the new ones from D-040 on. A number is never used twice.
In the kept ones, folders such as `src/analysis/` and releases such as V0.8 are those of the old tool.

## Closed with the old tool

These decisions were about code that is no longer here. Their full text is in the
[old decision log](https://github.com/alihmaidi1/Plattform-Migration/blob/old-tool/docs/decisions.md) on the branch `old-tool`.

| Decision | Subject | Now |
| --- | --- | --- |
| D-007 | When each missing skill is written | The list in [status](status.md#skills-still-due) |
| D-009, D-028, D-030 to D-033, D-035, D-036, D-039 | The form of the generated C# | D-047 |
| D-011, D-015, D-018, D-021, D-024, D-027, D-034 | What was read, reported and converted | Decided again with the release that needs it |
| D-012, D-014 | Exit codes | D-041 |
| D-022 | Publishing on npm after V0.6 | D-043 |
| D-023, D-029, D-037 | Answers that may differ from Express | Decided again with the first converted route |
| D-025, D-038 | The order of the releases | D-045 |

## D-001: Work uses the skills in this repository, not the ASP.NET account skills

- Date: 2026-12-23
- Status: Accepted
- Context: Ali's account has ASP.NET skills built on Carter and MediatR. The
  specification asks for controllers (V0.1 and V0.3).
- Decision: Use only the five skills in `.claude/skills/`. Do not use
  `architecture-patterns`, `ddd-patterns`, `testing-patterns` or
  `database-optimization` here.
- Reason: The account skills would steer the generated code to a different
  structure from the one the specification describes.
- Consequence: Guidance for ASP.NET generation, the canonical model and Prisma
  to EF Core is added as new skills when a release needs it.

## D-002: The specification is read from short files in `docs/spec/`

- Date: 2026-12-23
- Status: Accepted
- Context: The specification is a 64-page PDF. Reading all of it for each task
  is slow and fills the context.
- Decision: Keep one file per section and one per release, with the wording
  unchanged.
- Reason: A section number leads straight to its file. Summaries were rejected
  because they could drop a requirement.
- Consequence: A new version of the PDF means updating these files in the same
  change.

## D-003: The engine uses the TypeScript 6.0 compiler API

- Date: 2026-12-23
- Status: Accepted
- Context: The specification requires the TypeScript Compiler API but names no
  version. TypeScript 7 has a new and different API.
- Decision: Pin `typescript` to `~6.0.3`.
- Reason: `ts.createProgram` is not available from the `typescript` entry point
  in 7.1, and most documentation covers the 6.0 API.
- Consequence: Moving to 7.x later means rewriting code in `src/analysis/`,
  which is the only folder that imports `typescript`.

## D-004: Generated projects target .NET 10

- Date: 2026-12-23
- Status: Accepted
- Context: The specification asks for a supported .NET SDK but names no version.
- Decision: Generate projects for `net10.0`.
- Reason: It is the current long-term support release.
- Consequence: Users need the .NET 10 SDK to build the output.

## D-005: The engine uses npm and needs Node.js 22.12 or later

- Date: 2026-12-23
- Status: Accepted, partly replaced by D-046
- Context: The specification asks for a supported Node.js LTS version but names
  no version or package manager.
- Decision: Use npm. Support Node.js 22.12 and later, and check pull requests on
  22 and 26.
- Reason: npm comes with Node.js. Vitest 5 and Commander 15 need at least 22.12,
  and 26 is the active LTS line. pnpm was rejected because one package gains
  little from it.
- Consequence: Node.js 22 reaches its end of life on 2027-04-30. Raise the
  minimum then.

## D-006: ESLint, Prettier and dependency-cruiser check every pull request

- Date: 2026-12-23
- Status: Accepted, partly replaced by D-046
- Context: The code is written over many sessions. Rules that exist only in a
  skill can be missed, and the engine has almost no code yet to bring in line.
- Decision: `npm run lint` runs the three tools, and pull requests run it. The
  `clean-code` skill, the sixth skill in `.claude/skills/`, covers what they
  cannot check. Size and complexity limits apply to `src/` only.
- Reason: A failing check stops a problem before it is merged. General skills for
  SOLID or design patterns were rejected because they push toward layers that the
  current release does not need.
- Consequence: Development needs Node.js 22.13 or later because of ESLint 10. The
  built command still supports 22.12 (D-005).

## D-008: Ten rules keep the engine readable, and `src/analysis/` is split into folders

- Date: 2026-12-23
- Status: Accepted, partly replaced by D-042
- Context: Ali found the code of the first slice hard to follow, although it passed
  every check. The analysis was nine files side by side, failures had several shapes
  and messages sat inside the logic. Ali named the developerFolio project, with a
  folder per feature and a file per step, as the model.
- Decision: Follow the ten rules in the `clean-code` skill. Split `src/analysis/`
  into `project`, `express`, `routes` and `problems`, as described in
  `engine-architecture`. Tools check the imports and the disk access of rules 3, 4
  and 5, and `spec-reviewer` checks the rest.
- Reason: Size and complexity limits do not measure whether code is easy to
  understand. A separate skill was rejected because its rules would overlap with the
  two that exist. MediatR, endpoints and an interface per service were not taken
  over: they suit a server that answers many requests, not a tool that runs steps in
  order.
- Consequence: Folders are imported only through their `index.ts`, so each new folder
  needs one. `src/cli/index.ts` is the exception, because it starts the program.

## D-010: Every release ends with a review of the skills

- Date: 2026-12-23
- Status: Accepted
- Context: A skill stays useful after its stage, because later work returns to the same
  code. One that no longer matches the code is harmful, since Claude follows it anyway.
- Decision: The `release-check` skill (D-007) includes a step that goes through every
  skill in `.claude/skills/` and does one of these:
  - Keep it when it still matches the code, even if the release did not use it.
  - Update it when the code has changed and it describes something old.
  - Merge it when another skill has the same rules.
  - Delete it when the part it explains is gone from the project.
- Reason: Deleting a skill when its stage ends was rejected. An unused skill costs
  almost nothing, because only its name and description are loaded until it is needed.
- Consequence: A release is not finished until this review is done. Git keeps deleted
  skills.

## D-013: Lessons from other projects go into the existing skills

- Date: 2026-12-23
- Status: Accepted
- Context: Ali names open source projects to learn from, such as ESLint. Most are far larger
  than this engine, and copying their structure would break rule 10 of `clean-code`.
- Decision: Try an idea on this engine first. Add it to the skill that already covers the
  subject. Write a new skill only for a subject that no skill covers and that the current
  release needs. `docs/open-source-lessons.md` records what was taken, postponed and left
  out. Add a `rule-engine` skill to the list of D-007, due at the start of V0.8.
- Reason: A skill for each project was rejected, because its rules would overlap with the
  existing ones and nobody would know which to follow.
- Consequence: Ideas for a later release wait in that file and must be read when the
  release starts.

## D-016: Two more skills cover dependencies and the checks on GitHub

- Date: 2026-12-23
- Status: Accepted
- Context: Ali asked that the skills cover separation of concerns, dependency management,
  testability, extensibility, error handling, type safety, maintainability and CI/CD.
- Decision: Add `dependency-management` and `ci-cd`. The other topics have a home already,
  so their missing rules go there: error handling and extensibility to
  `engine-architecture`, type safety to `clean-code`, testability to `migration-testing`.
- Reason: A skill for each topic was rejected, because one rule would then stand in several
  places and the copies would drift apart.
- Consequence: Publishing stays with `release-check` (D-007).

## D-017: One skill covers design principles and patterns

- Date: 2026-12-23
- Status: Accepted
- Context: D-006 rejected general skills for SOLID and design patterns. Ali later asked for
  one, and wants it to cover nearly every pattern with an example.
- Decision: Add `design-principles`. Its main file goes from the problem to the pattern. The
  patterns are in reference files by group, which are read only when needed. Each entry says
  where the engine uses the pattern or may need it, and when not to use it.
- Reason: A skill for each principle was rejected, because they answer the same question. A
  plain catalog was rejected, because it pushes toward layers that nobody needs, which was
  the reason in D-006.
- Consequence: The code examples have to compile. Check them when TypeScript or .NET changes.
  Rule 10 of `clean-code` still decides when an abstraction is allowed.

## D-019: A release is a Git tag and a GitHub release, and V0.1 is version 0.1.0

- Date: 2026-12-23
- Status: Accepted, partly replaced by D-043 and D-050
- Context: The specification asks for a Git tag and a changelog (section 39.3) and names
  releases V0.1 to V2.0. npm versions have three numbers.
- Decision: V0.1 is `0.1.0` in `package.json` and the tag `v0.1.0`. A fix after it is `0.1.1`.
  `CHANGELOG.md` has an entry for each version, and the GitHub release repeats it. Nothing is
  published to npm.
- Reason: Publishing to npm was rejected for now, because the tool converts too little for
  people who do not know the project.
- Consequence: Users clone the repository. Publishing to npm later needs a free package name
  and a licence.

## D-020: GitHub publishes a release when its pull request is merged

- Date: 2026-12-23
- Status: Accepted
- Context: Claude's sessions may not create GitHub releases, so Ali had to publish V0.1 by hand.
  Ali asked that later releases need no such step.
- Decision: A job in `ci.yml` runs on `main` after all checks have passed. When the version in
  `package.json` has no tag, it creates the tag and the release from `CHANGELOG.md`. Only this
  job may write to the repository. Merging a release pull request is the approval to publish.
- Reason: A personal access token was rejected, because it is a secret that lasts and can do more
  than this one step. The token of the job ends with the job.
- Consequence: Whoever merges a change of the version publishes it. The version changes only in a
  release pull request.

## D-026: AI decides on the design where no rule covers a case, after asking the user

- Date: 2026-12-23
- Status: Accepted, partly replaced by D-045
- Context: The specification lets AI help with separate questions from V1.1 on. Ali wants it to be
  responsible for architecture and design decisions in the cases that the rules cannot cover.
- Decision: Rules come first. Where none covers a case, AI makes the design decision, and the tool asks
  the user before it writes the result. AI does not decide what the project does.
- Reason: Writing a decision that passed its checks without asking, and showing it in the report, was
  proposed because a large project may have many. Ali chose to be asked.
- Consequence: A run can stop for an answer. A decision is tried in a temporary copy first, and an
  approved one is saved, so that the same case is asked once. The role starts in V1.0. The
  [old roadmap](https://github.com/alihmaidi1/Plattform-Migration/blob/old-tool/docs/roadmap.md#the-role-of-ai) has the details. Approval before use also
  follows sections 8.4 and 26.

## D-040: `fmigration` starts from zero, and the old code stays on its own branch

- Date: 2026-12-26
- Status: Accepted
- Context: The old tool tied Express and ASP.NET Core together, and its output came from fixed forms. Ali called it a failed attempt and
  restarted the planning.
- Decision: The new tool uses no code of the old one, only its lessons. It stays in the same repository. The branch `old-tool` keeps the
  whole old tool as it was on `main`, with its history, tests and fixtures. `package.json` says `0.0.0` until the first release.
- Reason: Changing the old engine step by step was rejected, because its layers are the problem.
- Consequence: Read `old-tool` to learn how something behaved, but do not copy from it. The old releases `v0.1.0` and `v0.2.0` keep their
  tags, and the new tool will need these numbers too. That has to be solved before its first release, see
  [the publishing plan](publishing-plan.md).

## D-041: The tool is called `fmigration` and has four commands

- Date: 2026-12-26
- Status: Accepted
- Context: The [specification](spec/18-cli-requirements.md) lists many commands as examples and leaves the syntax open.
- Decision:
  - The commands are `scan`, `describe`, `plan` and `convert`, in this order. There is no `compare`.
  - Messages are in English.
  - Exit codes: 0 for success, 1 for a problem during the work, 2 for a command that is written wrong, 130 for a stop with Ctrl+C.
  - `--debug` shows the technical details of a fault.
  - What a step finds is saved in a folder beside the source project, such as `shop-migration/`, never inside it.
- Reason: Four steps are what a developer has to understand. Comparing with Express stays a test of our own while we build the tool.
- Consequence: Scripts will depend on the exit codes, so a change needs a new decision. In the old tool code 2 meant a fault of the tool. A
  fault now ends with 1.

## D-042: The command line, the engine and each framework are layers of their own

- Date: 2026-12-26
- Status: Accepted
- Context: The tool may one day convert from any framework to any other. In the old one, the parts knew too much of each other.
- Decision:
  - The command line has no logic. It gives the engine a plain request and gets a result, a problem or a question back.
  - The rules of each framework stand in a layer of their own, and the rules that all share in a separate one. A framework never uses another one.
  - A shared rule neither imports nor names a framework.
  - The folders are `src/cli`, `src/engine`, `src/rules/shared` and one folder in `src/rules` for each framework.
  - `npm run lint` refuses every breach, and `tests/architecture/` proves that it does.
- Reason: A rule that only a document holds is forgotten. A package for each layer was rejected, because folders with a check give the same
  border with less work.
- Consequence: Each new framework gets its folder and its name in the word check of `eslint.config.js`.

## D-043: Every release is published on npm

- Date: 2026-12-25
- Status: Accepted
- Context: D-022 planned npm for later. Ali wants the tool to be usable from the first release on.
- Decision: Publish on npm after every release, starting with V0.1. The [plan](publishing-plan.md) has the steps.
- Reason: Installing and running the tool on other computers is then tested from the start.
- Consequence: The npm account and the licence are needed before the end of V0.1. The README has to say plainly how little an early release does.

## D-044: The tool does not lean on the projects that it is tried on

- Date: 2026-12-25
- Status: Accepted
- Context: The first trial project is a site of articles. Rules that are written with one project in mind may work only there.
- Decision:
  - A release is named and explained by what the tool learns, not by a route of a trial project.
  - No release is finished on one project alone. The results of both trial projects are shown.
  - `npm run lint` refuses words of a trial project, such as `article` or `slug`, in names and texts under `src/`. Tests and examples may use them.
- Reason: A person who reviews code does not notice such a word every time.
- Consequence: A new trial project may add words to the check in `eslint.config.js`.

## D-045: The releases follow the new roadmap, and V0.1 is the command line alone

- Date: 2026-12-26
- Status: Accepted for V0.1, partly replaced by D-051. Ali is still reviewing the later releases
- Context: The old releases converted from the first one on and grew by kinds of code. Ali asked for small steps with one job each.
- Decision: V0.1 is only the command line. Its `scan` checks whether the folder is a suitable project and no more. The later releases first map the
  whole project and plan the target, and only then write C#. The [roadmap](roadmap.md) has the list.
- Reason: A map of the whole project shows what is there before anything is decided.
- Consequence: No command appears before it works. The release files of the specification describe the older plan, so the roadmap counts. AI helps
  earlier than D-026 says. The rest of D-026 holds: rules come first, and the tool asks before it writes a decision of AI.

## D-046: Node.js 22.13 is the oldest version

- Date: 2026-12-26
- Status: Accepted
- Context: D-005 promised 22.12, but ESLint needs 22.13. The checks therefore needed a second Node.js in one job.
- Decision: Promise 22.13, and let the check `Node 22` run on exactly that version.
- Reason: Every check then runs on the oldest version. Keeping 22.12 was rejected, because it is one small update away.
- Consequence: Node.js 22 reaches its end of life on 2027-04-30. Raise the minimum then.

## D-047: Choices for the generated project

- Date: 2026-12-25
- Status: Accepted
- Context: Ali answered these questions before the building started. Each one is used by the release that needs it.
- Decision: The routes, the shape of the answers and the checks of the developer stay as in the source. The usual way of ASP.NET Core decides how it
  is written, and not an example project. For the rest:

  | Subject | Choice |
  | --- | --- |
  | Shape of the project | The developer who uses the tool chooses among well-known ones |
  | Refusing a request | As the source does: an exception where it throws, a result where it returns one. The developer can change it |
  | Data access | As in the source: `DbContext` where it uses the database directly, a repository where it has a layer for it |
  | One folder per operation | Minimal API, with room for Carter later |
  | Mediator | MediatR 12.5.0, the free version, pinned |
  | Checking input | FluentValidation |
  | Settings of `.env` | The developer fills them in. The new project stops at the start with a clear message when one is missing |
  | Code that fails the cleanliness check | Delivered, with the place in the report. An option makes the tool stop instead |
  | Security mistakes of the source | Carried over as they are, and each one named in the report |

- Reason: The default is what the source does, because the developer knows it.
- Consequence: Details such as the default shape are still open and wait for their release.

## D-048: The engine runs in a process of its own

- Date: 2026-12-26
- Status: Accepted
- Context: The engine works without a pause, and so does the TypeScript Compiler API that it will use. Node.js notices Ctrl+C only between two
  pieces of work, so the tool could not say `Stopped.` before the work had ended.
- Decision: The command line reads the command, starts the engine in a second process, sends it the request and gets the answer back. Ctrl+C ends
  this process at once.
- Reason: A thread in the same process was tried on Linux and rejected. While it waited for a file that did not answer, neither ending the
  thread nor `process.exit` ended the tool. Leaving Ctrl+C to Node.js was rejected, because it gives no message, and no 130 on Windows.
- Consequence: Requests and answers have to be plain values, which D-042 already asks for. A command that needs the engine starts a second
  Node.js, which took about 30 ms on Linux. Help, version and wrong commands do not. From V0.11 on the command line has to know which files a stopped
  run has written.

## D-049: The licence is MIT

- Date: 2026-12-26
- Status: Accepted
- Context: Without a licence, others may read the public code but not use it, and the tool comes to npm (D-043).
- Decision: MIT, in `LICENSE` and in `package.json`.
- Reason: It is short, widely known, and lets everybody use and change the tool when the notice stays. Apache 2.0 was the alternative. It adds
  protection around patents, with a longer text.
- Consequence: A version that is published keeps this licence. A package that users install with the tool needs a licence that fits it, see
  `dependency-management`.

## D-050: The tags of the new tool start with `fmigration-v`

- Date: 2026-12-26
- Status: Accepted
- Context: V0.1 is `0.1.0` (D-019), which is free on npm. On GitHub the old tool has the tags `v0.1.0` and `v0.2.0`, and the job `Release` publishes only
  a version without a tag.
- Decision: The tag of a release is `fmigration-v` and the version, such as `fmigration-v0.1.0`. The old tags and releases stay as they are.
- Reason: The version then matches the name of the release everywhere. Renaming the old tags was rejected, because they are public. Starting with
  `0.3.0` was rejected, because the versions would never match the releases again.
- Consequence: The repository has two forms of tags. This replaces the form of the tag in D-019.

## D-051: All four commands exist before the work behind them is built

- Date: 2026-12-26
- Status: Accepted. Its details are Proposed until Ali merges them
- Context: D-045 says that no command appears before it works. Ali asked for all commands in the command line before the map of the project (V0.2)
  starts.
- Decision: `scan`, `describe`, `plan` and `convert` can be typed, with their folders, help and messages. `convert` takes the project and the folder
  for the new one. A command whose work is not built checks the folder as `scan` does, says that it is not ready, writes nothing and ends with 1.
  The help marks it with "(not ready yet)".
- Reason: The whole way is visible from the start, and each later release fills a command that is already there. Ending with 0 was rejected, because
  a script would take it for a success. A new exit code was rejected, because scripts depend on the codes of D-041.
- Consequence: The release that builds a step removes its mark and its message. Options such as the shape of the new project still wait for the work
  that needs them. Nothing checks the output folder of `convert` until V0.11 writes to it.
