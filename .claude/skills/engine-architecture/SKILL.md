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
| `src/cli/` | Parse arguments, run the pipeline, print the report, set the exit code | everything below |
| `src/analysis/` | Read source files, find routes, produce models and diagnostics | `src/models/` |
| `src/generation/` | Turn models into C# files | `src/models/` |
| `src/models/` | Internal representations and diagnostics | nothing in `src/` |
| `templates/aspnet/` | C# project templates, read by `src/generation/` | not code |

`npm run lint` checks the imports between these modules. When a module is added,
add its rule to `.dependency-cruiser.js` in the same change.

Check these rules on every change:

- `analysis` and `generation` never import each other. They meet only through
  `models`.
- Only `src/analysis/` imports `typescript`. No `ts.Node`, `ts.Symbol` or other
  compiler type appears in a model.
- Only `src/cli/` imports `commander`, writes to the console or calls
  `process.exit`. Other modules return values.
- Only `src/generation/` knows C#, .NET or ASP.NET names.

## The model is framework independent (5.2, 26)

A model describes what an endpoint does, not how Express or ASP.NET says it.

```ts
// src/models/route.ts
export type JsonValue =
  | null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

export interface SourceLocation { file: string; line: number }

export interface RouteModel {
  method: "GET";
  path: string;
  response: { status: number; body: JsonValue };
  source: SourceLocation;
}

export interface Diagnostic {
  code: string;
  message: string;
  source: SourceLocation;
}
```

Before adding a field, ask whether a different source framework could fill it
and a different target could consume it. Names such as `router`, `reqHandler`,
`controllerName` or `actionResult` fail that test. A controller name is a
generation decision, so `src/generation/` derives it from the path.

`source` is evidence. Every finding and diagnostic carries it, with a file path
relative to the source project.

## Pipeline

```
convert <source> <output>
  analysis:    source files  -> { routes: RouteModel[], diagnostics: Diagnostic[] }
  generation:  RouteModel[]  -> GeneratedFile[]   (relative path + content, in memory)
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
source folder.

## Grow only when needed (39.2, 43.2)

Add a module when its first supported capability is implemented, not before.
The roadmap is:

| Release | Addition |
| --- | --- |
| V0.1 | One direct GET route with static JSON |
| V0.2 | CRUD, route parameters, request bodies, DTOs |
| V0.3 | Controllers and services separated in the output |
| V0.4 | Versioned behavioral model, JSON Schema, Ajv |
| V0.5 | Business logic extraction |
| V0.6 | Prisma to EF Core |
| V0.8 | Rule engine |

Until those releases, do not add a rule engine, plugin system, SQLite, an AI
provider, a dependency injection container, or an interface with one
implementation. If a task seems to need one, say so and name the release it
belongs to.

The specification's invariants (section 26) are settled. If one conflicts with
the code, report the contradiction instead of working around it.

## Checklist for a new conversion pattern

1. Add or extend a fixture that shows the pattern (see `migration-testing`).
2. Extend the model only if it cannot already express the behavior.
3. Detect the pattern in `src/analysis/` (see `typescript-ast`).
4. Generate it in `src/generation/`.
5. Confirm that near misses of the pattern still produce diagnostics.
6. Update `docs/supported-patterns.md` (see `project-docs`).
