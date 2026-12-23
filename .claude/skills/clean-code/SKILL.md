---
name: clean-code
description: How to write and refactor TypeScript in the migration engine so that it stays small, typed and easy to test. Use when writing, changing, reviewing or refactoring code under src/ or tests/, or when a lint, formatting or module boundary check fails.
---

# Clean code in the engine

This skill covers how code is written inside a file. `engine-architecture`
decides which module it belongs to.

## What the tools check

`npm run lint` runs all three tools, and every pull request runs it too.
`npm run format` fixes the formatting.

| Tool | Checks | Configuration |
| --- | --- | --- |
| ESLint | `any`, unsafe types, unused code, size and complexity limits, console and disk writes outside `src/cli/` | `eslint.config.js` |
| Prettier | Formatting | `.prettierrc.json` |
| dependency-cruiser | Imports between modules, circular imports, who may import `typescript` and `commander` | `.dependency-cruiser.js` |

When a check fails, change the code. Do not raise a limit, add an ignore entry
or write a disable comment to get past it. If a rule is wrong for a real case,
show the case to the user and let them decide.

The limits are an upper bound, not a target. The rest of this skill is what the
tools cannot see.

## One responsibility

- A function does one thing at one level of detail. If its description needs
  "and", split it.
- A file holds one topic and is named after it: `route-path.ts`, not `utils.ts`,
  `helpers.ts` or `common.ts`.
- Split because a part has its own meaning and name, not to satisfy a line count.
  `handleRoutePart2` is worse than one longer function.
- Return early for the cases that stop, and keep the main path unindented.

## Names say what the code knows

- Functions are verbs that name the result: `findExpressApps`, `evaluateLiteral`.
  Avoid `process`, `handle`, `manage` and `doWork`.
- Booleans read as a statement: `isExpressApp`, `hasMiddleware`.
- Use the words of the specification: route, handler, diagnostic, fixture. One
  concept has one word everywhere.
- A comment explains why. If it explains what, rename something instead.

## Return results, keep effects at the edge

Analysis and generation take values and return values. They do not print, end the
process, change their arguments or keep state between calls. `src/cli/` writes
files and prints.

```ts
// Wrong: generation decides to write, so a test needs a disk and the CLI
// cannot look for conflicts first.
export function generateController(route: RouteModel, outputFolder: string): void {
  writeFileSync(join(outputFolder, "HelloController.cs"), renderController(route));
}

// Right: the caller decides what happens to the file.
export function generateController(route: RouteModel): GeneratedFile {
  return { path: "Controllers/HelloController.cs", content: renderController(route) };
}
```

## Unsupported is a result, not an error

An expected outcome belongs in the return type, so the compiler makes the caller
handle it. Throw only when the whole run must stop.

```ts
// Wrong: the route disappears and nobody learns why.
function readRoute(call: ts.CallExpression): RouteModel | undefined {
  try {
    return parseRoute(call);
  } catch {
    return undefined;
  }
}

// Right: every call ends as a route or as a diagnostic.
type RouteResult =
  | { ok: true; route: RouteModel }
  | { ok: false; diagnostic: Diagnostic };
```

- Never write an empty `catch`, and never return `null`, `undefined` or a default
  value to hide a case that is not handled.
- Tell variants apart with a literal field such as `ok` or `kind`, and handle all
  of them with `switch`. The linter reports a missing case.

## Types carry the rules

- No `any`. Data from outside, such as parsed JSON, starts as `unknown` and is
  checked before use.
- Avoid `as` and never use `!`. Use a guard, such as `ts.isCallExpression`, so
  that the check really happens.
- Make wrong states impossible to write. `{ ok, route?, diagnostic? }` allows
  both or neither; the union above does not.
- Mark parameters `readonly` when they hold arrays: `routes: readonly RouteModel[]`.

## No layer before it is needed

- Write plain functions. Use a class only for state that lives across calls.
- No interface with one implementation, factory, base class, options object for
  one caller, or parameter that always has the same value.
- Repeat code twice before sharing it. Share it when the copies must change
  together, not because they look alike.
- Delete unused code. Do not keep it for a later release.

## Before you finish

1. Read the whole diff once as a reviewer. Remove what the task did not need.
2. Run `npm run typecheck`, `npm run lint` and `npm test`.
3. Keep a refactoring in its own commit, with no change in behavior and no
   change to the tests' expectations.
