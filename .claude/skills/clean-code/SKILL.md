---
name: clean-code
description: How to write and refactor TypeScript in the migration engine so that it stays small, typed and easy to test. Use when writing, changing, reviewing or refactoring code under src/ or tests/, or when a lint, formatting or module boundary check fails.
---

# Clean code in the engine

The goal is that a new reader understands a file on the first read. Passing the
linter does not prove that.

## The ten rules

The numbers are shared with the reviewer and with `engine-architecture`, which
explains rules 3 and 4.

| # | Rule | Checked by |
| --- | --- | --- |
| 1 | One folder per part, one file per step | Review |
| 2 | The file name says what the file does | Review |
| 3 | A folder has one door, its `index.ts` | `npm run lint` |
| 4 | Reading knows no C#, generation knows no Express; they meet in `models` | `npm run lint` for imports, review for names |
| 5 | The disk is used in fixed places; other functions take data and return a result | `npm run lint` for the disk, review for changed arguments and kept state |
| 6 | A main function reads as a list of steps | Review |
| 7 | A function searches, decides or reports, not several of these | Review |
| 8 | Success and failure have one shape, `Result` | Review |
| 9 | One word per idea, and all messages in `problems/` | Review |
| 10 | No interface or layer before two real uses | Review |

`spec-reviewer` checks the review rules before a pull request is opened.

### 1. One folder per part, one file per step

If the description of a file or function needs "and", it may need a split. Split
because a part has its own meaning and name, not to satisfy a line count:
`handleRoutePart2` is worse than one longer function.

```
Wrong                         Right
analysis/                     analysis/routes/
  routes.ts   path, handler,    read-route.ts    puts the steps together
              status and body   read-path.ts     the path
                                read-handler.ts  the handler
                                read-json.ts     the static JSON
```

### 2. The file name says what the file does

Name the file after its main function: `read-path.ts` holds `readPath`. A file of
types is named after the type.

```
Wrong: utils.ts, helpers.ts, common.ts, express-stuff.ts
Right: read-path.ts, find-usages.ts, locate.ts
```

### 5. Data in, result out

Analysis and generation do not print, write, end the process, change their
arguments or keep state between calls. Only `src/cli/` writes to the disk, and only
`src/cli/`, `src/analysis/project/` and `src/generation/templates/` read from it.

```ts
// Wrong: a test needs a disk, and the CLI cannot look for conflicts first.
export function generateController(route: RouteModel, outputFolder: string): void {
  writeFileSync(join(outputFolder, "HelloController.cs"), renderController(route));
}

// Right: the caller decides what happens to the file.
export function generateController(route: RouteModel): GeneratedFile {
  return { path: "Controllers/HelloController.cs", content: renderController(route) };
}
```

### 6. A main function reads as a list of steps

Every line is at the same level of detail. Loops and conditions live in the steps.

```ts
// Wrong: the reader must follow every branch to learn what happens.
export function analyzeProject(folder: string): ProjectAnalysis {
  const project = loadProject(folder);
  let appCount = 0;
  for (const file of project.files) {
    if (isJavaScript(file)) { /* ... */ continue; }
    for (const usage of findExpressUsages(file, project.checker)) {
      if (usage.kind === "app-created") appCount += 1;
      // ... and 30 more lines
    }
  }
}

// Right: the names tell the story, and each step can be read alone.
export function analyzeProject(folder: string): ProjectAnalysis {
  const project = loadProject(folder);
  const scan = scanProject(project);
  const { routes, problems } = collectRoutes(scan, project.checker);
  return buildReport(routes, [...scan.problems, ...problems], project.root);
}
```

In every function, return early for the cases that stop and keep the main path
unindented.

### 7. Search, decide or report

- **Search** walks the code and collects.
- **Decide** looks at one thing and says what it is.
- **Report** turns that answer into a problem for the user.

A function that puts these together, such as `scanFile`, only calls them.

```ts
// Wrong: walks the tree, decides and writes the message in one place.
function visit(node: ts.Node): void {
  if (loadsExpress(node)) problems.push({ code: "...", message: "Express is ...", node });
  ts.forEachChild(node, visit);
}

// Right: three functions, each with one job.
findExpressUsages(file, checker); // search
classifyUsage(node, checker); //     decide
reportUsage(usage); //               report
```

### 8. One shape for success and failure

```ts
type Result<T> = { ok: true; value: T } | { ok: false; problem: Problem };
```

An unsupported pattern is an expected outcome, so it is a `Result`, not an
exception. Throw only when the whole run must stop, such as for a missing folder.

```ts
// Wrong: the route disappears and nobody learns why.
function readPath(node: ts.Expression): string | undefined {
  return ts.isStringLiteralLike(node) ? node.text : undefined;
}

// Right: every call ends as a value or as a problem.
function readPath(node: ts.Expression): Result<string> {
  if (!ts.isStringLiteralLike(node)) return failure(reportPathNotLiteral(node));
  return success(node.text);
}
```

- `undefined` has one meaning: a search found nothing, and that is fine. The caller
  then decides whether it is a problem.
- Do not add a second result type, such as `{ ok: false; node }`. Only the analysis
  needs `Result` today, so it lives in `src/analysis/problems/`. When generation
  needs it too, move the shape to `src/models/` instead of writing another one.
- In a `catch`, handle only the error that you expect and throw every other one again, as
  `src/cli/program.ts` does. An error message names the file or folder that it is about.
- Never write an empty `catch`, and never return `null` or a default value to hide
  a case that is not handled.

### 9. One word per idea

The first word of a function tells what it returns:

| Name | Returns |
| --- | --- |
| `read...` | A `Result` |
| `collect...` | Everything that worked, and a list of problems for the rest |
| `find...` | What was found, or `undefined` or an empty list |
| `classify...` | One of several kinds, or `undefined` |
| `is...`, `has...`, other statements such as `loadsExpress` | `boolean` |
| `report...` | A `Problem`, or a list of them |

Other verbs are fine when they name the result, such as `loadProject` or
`buildReport`. Avoid `process`, `handle`, `manage` and `doWork`.

Use the words of the specification: route, handler, diagnostic, fixture. A
`Problem` is what the analysis cannot convert. It becomes a `Diagnostic`, with a file
and line, only in the final report.

Every message of the analysis is written in `src/analysis/problems/`, so the logic
stays readable and the wording stays consistent. Another module that reports problems
gets its own `problems/`. Only the message of an exception that stops the run stays
next to its `throw`.

```ts
// Wrong: the message hides the decision.
if (extra) {
  return unsupported(
    "unsupported-route-handler",
    "The route has more than one handler or middleware.",
    call,
  );
}

// Right
if (extra) return failure(reportSeveralHandlers(call));
```

A comment explains why. If it explains what, rename something instead. When a check exists
only for a rare case, the comment shows that case, because nobody can guess it from the code:

```ts
// Wrong: repeats the code.
// Skip the first argument if it is a spread.

// Right: shows the source that needs the check.
// app.get(...args) may hold a path and a handler, so it is not a setting like app.get("env").
```

### 10. No layer before two real uses

- Write plain functions. Use a class only for state that lives across calls.
- No interface with one implementation, factory, base class, options object for
  one caller, or parameter that always has the same value. This is about
  abstraction: an `interface` that describes data, such as `RouteModel`, is fine.
- Share code once it is really used twice and the copies must change together, not
  because they look alike.
- Delete unused code. Do not keep it for a later release.

```ts
// Wrong: one reader exists, so the interface only adds a jump.
interface PathReader { read(node: ts.Expression): Result<string> }
class StringPathReader implements PathReader { /* ... */ }

// Right
export function readPath(node: ts.Expression): Result<string> { /* ... */ }
```

## Types carry the rules

- No `any`. Data from outside, such as parsed JSON, starts as `unknown` and is
  checked before use.
- Do not use `as` to claim a type that nobody checked, and never use `!`. Use a guard, such
  as `ts.isCallExpression`, so that the check really happens. `as const` is fine, because it
  claims nothing. The linter reports the others in `src/`.
- Check data from outside once, where it comes in, and pass on the typed value. The code
  behind that point does not check again.
- Make wrong states impossible to write. `{ ok, value?, problem? }` allows both or
  neither; the union in rule 8 does not.
- Tell variants apart with a literal field such as `ok` or `kind`, and handle all
  of them with `switch`. The linter reports a missing case.
- Mark parameters `readonly` when they hold arrays: `routes: readonly RouteModel[]`.
- Use `boolean` for a fact with two answers, such as `isMissing`. A parameter that switches
  what a function does becomes two functions, or a literal union that names the choices.

```ts
// Wrong: a file without a version gives undefined, and the type says string.
const { version } = JSON.parse(text) as { version: string };

// Right: the check and the type cannot differ.
const data: unknown = JSON.parse(text);
if (!hasVersion(data)) throw new Error("package.json has no version");
```

```ts
// Wrong: the call does not say what true means, and a third case has no place.
interferenceAt(node, true);

// Right: the type lists the cases, as in find-interferences.ts.
type Timing = "in-place" | "any-time" | "around-app";
```

## What the tools check

`npm run lint` runs all three tools, and every pull request runs it too.
`npm run format` fixes the formatting.

| Tool | Checks | Configuration |
| --- | --- | --- |
| ESLint | `any`, unsafe types, unused code, size and complexity limits, console and disk writes outside `src/cli/` | `eslint.config.js` |
| Prettier | Formatting | `.prettierrc.json` |
| dependency-cruiser | Rules 3, 4 and 5: imports between folders, who may use the disk, `typescript` and `commander`, circular imports | `.dependency-cruiser.js` |

When a check fails, change the code. Do not raise a limit, add an ignore entry
or write a disable comment to get past it. If a rule is wrong for a real case,
show the case to the user and let them decide. The limits are an upper bound, not
a target.

## Before you finish

1. Read each changed file once as a new reader. Where you had to stop and go back,
   fix the name, the order or the split.
2. Remove what the task did not need.
3. Run `npm run typecheck`, `npm run lint` and `npm test`.
4. Keep a refactoring in its own pull request, with no change in behavior and no
   change to the tests' expectations.
