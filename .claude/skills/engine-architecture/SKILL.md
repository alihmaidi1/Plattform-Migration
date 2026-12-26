---
name: engine-architecture
description: Layers of fmigration and which may use which. Use when adding or moving a file under src/, creating a folder, wiring a command to the engine, adding a framework, or deciding where new logic belongs.
---

# Engine architecture

`fmigration` reads an Express + TypeScript project and writes an ASP.NET Core project. It may one day go from any
framework to any other, so no part may know more than it needs (D-042).

## Layers

| Folder | Does | May use |
| --- | --- | --- |
| `src/cli/` | Understands the command, asks the developer, prints, sets the exit code (see `cli-behavior`) | `src/engine/` |
| `src/engine/` | Gets a request, runs the steps, returns what came out | `src/rules/*` |
| `src/rules/shared/` | Rules that fit every framework | nothing in `src/` |
| `src/rules/<framework>/` | Everything that knows this framework, such as `express` or `aspnet` | `src/rules/shared/` |

`npm run lint` checks all of this through `.dependency-cruiser.js` and `eslint.config.js`, and `tests/architecture/`
proves that the checks refuse what they should. When a folder or a border is added, change the check and its test in the same
pull request.

A folder exists only when it has code. Create `src/rules/aspnet/` with its first rule, not before.

## The command line has no logic

If the tool gets a web page one day, only `src/cli/` is replaced. So the engine never prints, never reads arguments and never
knows that a terminal exists.

Between the two go plain values, because the engine runs in a process of its own (D-048). The engine gets a request and returns one of three things:

| Kind | Holds | The command line |
| --- | --- | --- |
| Result | The report | Prints it |
| Problem | What is wrong, the value, and the next step | Prints it and ends with an error |
| Question | The choices and the default | Asks, then sends the same request again with the answer |

Questions start with V0.7. Do not build them earlier.

```ts
// Wrong, in src/cli/: a decision about the project.
if (!packageJson.dependencies.express) print("This is not an Express project.");

// Right: the engine decides, and the command line shows the answer.
const result = await runEngine({ step: "scan", source: resolve(folder) });
```

## Each framework stays in its own layer

Ask of every rule: would it still be true with other frameworks on both sides?

- **Yes:** it is shared. It neither imports nor names a framework or a library.
- **No:** it belongs to the framework that makes it true.
- **Partly:** split it. "Every route needs a name" is shared. "The name ends with `Controller`" is ASP.NET Core.

```ts
// Wrong, in src/rules/shared/: the shared rule knows one target.
return `${name}Controller`;

// Right: the shared rule finds the name, and src/rules/aspnet/ adds its own ending.
return name;
```

Only `src/engine/` brings two frameworks together. A third framework is then a new folder, and no old rule changes.

Never write a word of a project that the tool is tried on into `src/` (D-044). A rule that needs the word `article` works for one project only.

## Every folder has one door (rule 3 of `clean-code`)

Import a folder only through its `index.ts`, which exports what others need and nothing else. Files in the same folder import
each other directly. A folder inside a layer is private to that layer.

```ts
// Wrong: reaches into the folder, so its files can no longer be moved or renamed.
import { readPath } from "./routes/read-path.js";

// Right
import { readRoutes } from "./routes/index.js";
```

`src/cli/index.ts` starts the program, so tests start the built command or import `src/cli/run-program.ts`.

## One question, one owner

When two places answer the same question, a later fix reaches only one of them and the same bug comes back. Before you
write a check, look for the function that already answers it.

- If the owner answers almost what you need, extend it. Do not write a second version next to the caller.
- Pass on an answer that an earlier step already found instead of working it out again.
- Two questions that only look alike keep two owners.

Start a table of questions and owners here when a question gets asked in a second place.

## The parts of the tool

```
Source Adapters -> Analysis Engine -> Canonical Model -> Rule Engine | AI Engine -> Code Generators -> Verification Engine
```

This is what the tool does, in order. The [roadmap](../../../docs/roadmap.md) says when each part begins. The part that
says where its files go is written with that release. The form of the Canonical Model is not agreed yet, see `canonical-model`.

## Safety

1. **The source is read only.** Never open a source path for writing. The linter refuses every write function in `src/`
   until a release has to write. That release opens one place for it.
2. **Never overwrite files of the user.**
3. **What is not understood is reported** with file and line. Never skip it silently and never guess.
4. **Same input, same output.** Sort explicitly. Put no times, absolute paths or random values into files.

## What happens when something goes wrong

| Case | In the code | The user sees |
| --- | --- | --- |
| The tool does not understand a part of the source | An entry in the report, and the work goes on | File, line and reason |
| The work cannot be done, such as a missing folder | The engine returns a problem | One message with the next step, exit code 1 |
| The work of a step is not built yet | `run-request.ts` returns a problem after the check of the folder | "Not ready in this version", exit code 1 |
| The command is written wrong | The command line finds it, and the engine never runs | One message with a right example, exit code 2 |
| The system cannot read a file, for a reason that nobody expected | The engine returns a problem with the message of the system | The path and the reason, exit code 1 |
| The tool has a fault | `throw new Error(...)`, and only `src/cli/` catches it | "This is not your mistake", exit code 1 |

- The deeper a function is, the less it knows about the user. It returns or throws.
- Catch an error only to add what is known here, such as the file name, and pass on the first error as `cause`.
- One problem must not hide the others.

## Grow only when needed

Until the release that needs it, do not add a plugin system, a database, an AI provider, a dependency injection container or an
interface with one implementation. If a task seems to need one, say so and name the release.

Section 26 of the specification is settled. Report a conflict with it instead of working around it.
