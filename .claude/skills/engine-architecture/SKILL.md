---
name: engine-architecture
description: Module boundaries and dependency rules for the migration engine. Use when adding or moving a file under src/, creating a module, changing the route model, wiring a CLI command, or deciding where new logic belongs.
---

# Engine architecture

The engine is a TypeScript CLI that reads an Express + TypeScript project and
generates an ASP.NET Core project. Section numbers below refer to the
Universal Software Migration Platform specification, v1.4.

## Modules (43.1)

| Path | Responsibility | May import |
| --- | --- | --- |
| `src/cli/` | Parse arguments, run the pipeline, print the report, set the exit code (see `cli-behavior`) | everything below |
| `src/analysis/` | Read source files, find routes, produce models and diagnostics | `src/models/` |
| `src/generation/` | Turn models into C# files | `src/models/` |
| `src/models/` | Internal representations and diagnostics | nothing in `src/` |
| `templates/aspnet/` | C# project templates, read by `src/generation/` | not code |

`npm run lint` checks the imports between these modules. When a module is added,
add its rule to `.dependency-cruiser.js` in the same change.

### Folders inside `src/analysis/`

```
src/analysis/
  index.ts             the door: analyzeProject
  analyze-project.ts   the main function, a list of steps
  scan/                step 1: uses of Express, and files that cannot be read
  imports/             follows imports to the files that they load
  inventory/           lists every part of the project, and whether the app uses it
  interference/        rejects routes that earlier unsupported code may affect
  build-report.ts      last step: plain routes and diagnostics with file and line
  project/             opens the source project and lists its files
  express/             finds where Express and the app are used
  routes/              reads each route: its method and path
  syntax/              small questions about one expression or name
  lists/               reads the lists that the project holds in memory
  handlers/            reads what the function of a route does, and the functions it calls
  bodies/              finds the fields of request bodies and their types
  comments/            finds the comments of a route
  problems/            Problem, Result and every message
```

`problems/`, `project/`, `comments/` and `syntax/` import no other folder of the analysis. `express/` may
use `problems/`, `lists/` may use all of these, `handlers/` may use these and `lists/`, `bodies/` may use what `handlers/` found, and `routes/` may use all of them. `imports/` uses `express/` and
`project/`, and `scan/`, `interference/` and `inventory/` may use all of these, but not each other. Add a folder when a part has several
files of its own, not for a single file.

### Folders inside `src/generation/`

```
src/generation/
  index.ts             the door: generateProject
  generate-project.ts  the main function
  behavior/            looks through the steps of a route
  setup/               writes Program.cs and the files of Support/
  controllers/         groups routes, and writes each controller and its actions
  functions/           groups functions by source file, and writes a class for each
  bodies/              writes a class for each body with known fields
  lists/               writes a class for the items of each list, and one for the lists of each file
  names/               project, controller and action names
  csharp/              C# strings, comments, values, types and statements
  templates/           reads and fills the files of templates/aspnet/
  problems/            what ASP.NET Core cannot repeat, and its messages
```

### Folders inside `src/cli/`

```
src/cli/
  index.ts             starts the program
  program.ts           the commands, their arguments and how they end
  convert.ts           the main function of `convert`, a list of steps
  take-inventory.ts    compares every part of the project with what was converted
  format-report.ts     the text that the user sees
  read-package-json.ts the version and description of the tool
  files/               checks the folders of the user and writes the new files
  errors/              what stops the command, and how a failure is explained
```

`errors/` imports no other folder of the CLI, and `files/` may use `errors/`.

### Every folder has one door (rule 3)

Import a folder only through its `index.ts`, which exports what others need and
nothing else. Files in the same folder import each other directly.

```ts
// Wrong: reaches into the folder, so its files can no longer be moved or renamed.
import { readPath } from "./routes/read-path.js";

// Right
import { collectRoutes } from "./routes/index.js";
```

A folder inside another one is private to it: `src/cli/` and the tests import
`src/analysis/index.ts`, never `src/analysis/routes/index.ts`. The one exception is `src/cli/`: its `index.ts` starts
the program, so tests import `src/cli/program.ts`.

Check these rules on every change:

- `analysis` and `generation` never import each other. They meet only through
  `models`.
- Only `src/analysis/` imports `typescript`. No `ts.Node`, `ts.Symbol` or other
  compiler type appears in a model.
- Only `src/cli/` imports `commander`, writes to the console or sets the exit code. Other
  modules return values.
- Only `src/generation/` knows C#, .NET or ASP.NET names, and it knows nothing of
  Express (rule 4).
- Only `src/cli/` writes to the disk. Only `src/cli/`, `src/analysis/project/` and
  `src/generation/templates/` read from it (rule 5).

```ts
// Wrong, in src/analysis/: the analysis decides a C# name.
return { path: "/hello", controllerName: "HelloController" };

// Right: the model says what the route does. Generation derives the name.
return { method: "GET", path: "/hello", steps: [respondWith({ ok: true })] };
```

## The model is framework independent (5.2, 26)

A model describes what an endpoint does, not how Express or ASP.NET says it.

The types are in `src/models/`: `RouteModel`, `MiddlewareModel`, `FunctionModel`, `Step`, `Condition`, `Value`, `HttpMethod`, `Diagnostic`, `SourceLocation` and
`GeneratedFile`.

Before adding a field, ask whether a different source framework could fill it
and a different target could consume it. Names such as `router`, `reqHandler`,
`controllerName` or `actionResult` fail that test. A controller name is a
generation decision, so `src/generation/` derives it from the path.

`source` is evidence. Every finding and diagnostic carries it, with a file path
relative to the source project.

## One question, one owner

When two places answer the same question, a later fix reaches only one of them and the
same bug comes back. Before you write a check, look for the function that already answers it:

| Question | Owner |
| --- | --- |
| Is this name the Express app? | `findAppDeclaration` in `analysis/express/` |
| Is this path plain text that can be converted? | `readPath` in `analysis/routes/` |
| Does a call such as `app.post` belong to a converted HTTP method? | `findHttpMethod` in `analysis/routes/`, from the table `HTTP_METHODS` in `models/` |
| Which call ends a chain? | `findEndOfChain` in `analysis/express/` |
| Do two paths match the same requests, or some of them? | `normalizePath`, `isCoveredBy`, `sharesRequests`, `mayBeInFolder` and `isInFolder` in `models/` |
| Which value of the request, parameter or result does this code read? | `readOperand` in `analysis/handlers/` |
| Which function does this name stand for? | `findFunction` in `analysis/handlers/` |
| Which list does this name stand for? | `findListDeclaration` in `analysis/lists/` |
| Does the app use this part of the source? | `listParts` in `analysis/inventory/` |
| Was this part of the source converted? | `takeInventory` in `cli/` |
| When does a function in `app.use` run in the new project? | `placeMiddleware` in `analysis/routes/` |
| Does this statement change a list or a counter? | `readChange` in `analysis/handlers/` |
| Does this value or step change data, or depend on it? | `changesData` and `readsData` in `models/` |
| Which fields does a body have, and of which types? | `findBodyRecords` in `analysis/bodies/` |
| Which declaration at the top level does a name lead to, through imports? | `findTopLevelSymbol` in `analysis/syntax/` |
| What can this value be when the project runs? | `findKinds` in `models/` |
| May this source file be read? | `canReadFile` in `analysis/project/` |
| Which file does this import load? | `resolveSpecifier` in `analysis/project/` |
| Which controller does this path belong to? | `nameController` in `generation/names/` |
| In which order are routes and problems shown? | `sortBySource` in `models/` |
| May this folder be written to? | `checkSeparate` in `cli/files/` |

- If the owner answers almost what you need, extend it. Do not write a second version
  next to the caller.
- Pass on an answer that an earlier step already found instead of working it out again.
- Two questions that only look alike keep two owners. Express and C# both ignore case in
  some names, for different reasons.

## Pipeline

```
convert <source> <output>
  analysis:    source files  -> { routes, middleware, requestBody, diagnostics, parts }
  generation:  these models  -> GeneratedFile[]   (relative path + content, in memory)
  cli:         write files, print the report
```

Generation returns files in memory. This keeps it testable without a disk and
lets the CLI check for conflicts before it writes anything.

## Safety rules (2.2, 11.5, 19, 21)

1. **The source is read only.** Never open a source path for writing. Refuse to
   run when the output path equals the source path or is inside it.
2. **Never overwrite user files.** If any target file already exists, list the
   conflicts, write nothing and exit with an error.
3. **Unsupported means reported.** Analysis returns a diagnostic for a pattern
   it cannot convert. It never skips silently and never guesses.
4. **Same input, same output.** Sort files and routes explicitly. Do not put
   timestamps, absolute paths or random values in generated files.

Expected problems, such as an unsupported route, are diagnostics in the return
value. Throw only for conditions that stop the whole run, such as a missing
source folder. `addFileToError` in `analysis/project/` adds the file name to a failure of the parser.

## What happens when something goes wrong

Each case has one answer, and this table is where it is decided:

| Case | In the code | The user sees |
| --- | --- | --- |
| The source has a pattern that is not supported | A `Result` with a `Problem` | An entry in the report with file and line |
| ASP.NET Core cannot repeat a route | A `Diagnostic` from `generation/problems/` | The same kind of entry |
| The model cannot say what the source does, such as a value that is `null` or missing | A `Problem` from the analysis | The same kind of entry |
| It is unclear whether a route is safe to convert | A `Problem`. Never a guess (D-011) | The same kind of entry |
| The user has to change something, such as a wrong folder | `StopError` in `src/cli/` | One message, exit code 1 |
| The disk refuses to read or write files of the user | The error of the disk, turned into a `StopError` in `src/cli/` | The same, and what happened to the files |
| The engine is in a state that should not exist | `throw new Error(...)`, and nobody catches it on the way | The stack trace, exit code 2 |

- The deeper a function is, the less it knows about the user. It returns or throws. Only
  `src/cli/` decides what is printed and which code ends the program (`cli-behavior`).
- Catch an error only to add what is known here, such as the file name, and pass on the
  first error as `cause`.
- One problem must not hide the others. A route that fails does not stop the next one.

`clean-code` rule 8 shows how to write `Result`.

## Where a new part goes

| New | Change | Leave alone |
| --- | --- | --- |
| Way to write a supported route | One step in `analysis/routes/` or `analysis/express/` | The model and generation |
| Kind of response or method | The model first, then one step on each side | The code of the other methods |
| Name or layout of the C# code | `generation/` and `templates/aspnet/` | The analysis |
| Limit of ASP.NET Core | `generation/problems/` | The analysis |
| Command or option | `src/cli/` | Everything else |

If a change touches a folder in the last column, the boundary may be in the wrong place. Say
so before writing around it.

Extend by adding a step or a case, and let the tools find the other places: when a union such
as `Timing` gets a new case, `npm run lint` fails for each `switch` that does not handle it.

An interface comes with the second real use (rule 10 of `clean-code`). The specification
plans providers and adapters (section 16). The models are already that seam: a second source
framework would be another module that returns `RouteModel`, and a second target another one
that reads it. Extract the shared interface when that second module is written, not before.

## Grow only when needed (39.2, 43.2)

Add a module when its first supported capability is implemented, not before.
`docs/roadmap.md` says which release brings what.

Until the release that needs it, do not add a rule engine, plugin system, SQLite, an AI
provider, a dependency injection container, or an interface with one
implementation. If a task seems to need one, say so and name the release it
belongs to.

The specification's invariants (section 26) are settled. If one conflicts with
the code, report the contradiction instead of working around it.

## Checklist for a new conversion pattern

1. Add or extend a fixture that shows the pattern (see `migration-testing`).
2. Extend the model only if it cannot already express the behavior.
3. Detect the pattern in `src/analysis/` (see `typescript-ast`).
4. Generate it in `src/generation/` (see `aspnet-generation`).
5. Confirm that near misses of the pattern still produce diagnostics.
6. Update `docs/supported-patterns.md` (see `project-docs`).
