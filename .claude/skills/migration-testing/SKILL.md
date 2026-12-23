---
name: migration-testing
description: How to test the migration engine with Vitest, fixtures, dotnet build and source-to-target HTTP comparison. Use when adding a fixture or test, checking that generated C# builds and behaves like the Express source, or preparing a release.
---

# Testing a migration

A conversion is correct when the generated project builds and gives the same
observable result as the source. Compilation alone is not enough (specification
section 13.1). Section numbers refer to the v1.4 specification.

## Levels

| Level | Proves | Needs |
| --- | --- | --- |
| Analysis | A source snippet gives the expected model or diagnostic | Vitest |
| Generation | A model gives the expected C# files | Vitest |
| Command | The built command prints and ends as `cli-behavior` says | `npm run build` |
| Build | The generated project compiles | .NET SDK |
| Differential | Source and target answer the same requests alike | .NET SDK, running servers |

Write most cases at the first two levels. Use the last two once per fixture.
Build and differential tests are in `tests/e2e/`, which `npm run test:e2e` runs. Add a
value or name that is easy to convert wrongly to `tests/e2e/hard-values.ts`. If the .NET SDK is missing, those tests must fail or be reported
as not run. They must never pass silently.

## The built command

`tests/cli/run.ts` calls the functions of the command inside the test. It is fast and right
for messages and reports, but it does not see what happens to a real process. Start
`dist/cli/index.js` with `spawn` for these cases:

- Standard output that is closed early.
- An unexpected exception, with its exit code.
- The version and one conversion, to prove that the build contains the templates.

Keep these tests few, because each one starts Node.js.

## Windows

Users run the tool on Windows, so it has to pass its tests there as well as on Linux. When
you write code or a test:

- Build paths with `join` and compare them with `join`. Paths in reports and in
  `GeneratedFile` always use `/`.
- Two names that differ only in case are the same file.
- Link folders in tests with the type `"junction"`, which needs no special rights.
- Do not call `sh` or tools such as `head`. Write the step in Node.js.
- Stop a started program before you delete its folder. Windows does not delete files in use.

If a case cannot exist on Windows, skip it with `it.skipIf(process.platform === "win32")`
and say why in its name or in a comment, so that the report shows it.

## Fixtures (43.3)

```
fixtures/hello-api/
  package.json
  src/app.ts            the Express source
  expected/requests.json   requests to send, with expected status and body
  expected/report.json     expected diagnostics
```

- `hello-api` comes first. Later releases add `student-crud`, `business-rules`,
  `messy-students`, `prisma-students` and `order-management`.
- The source must read its port from `process.env.PORT`.
- Include unsupported routes on purpose. `expected/report.json` proves that they
  are reported and not dropped.
- Write expected values from the source's real behavior. Run it if unsure.
  Never copy them from the generated target.
- Do not edit a fixture to make a test pass.

## Cases for every new pattern

1. The supported form, plus each accepted variation.
2. Near misses that must give a diagnostic, checked by code, file and line.
3. Look-alikes that must give nothing, such as `map.get("/x")` and
   `app.get("env")`.
4. The other ways to write the same code, from the table in `typescript-ast`.
5. Every earlier fixture (43.4).

Compare the complete result of a case, all routes and all diagnostics. A test that only
looks for one expected diagnostic misses a second, wrong one. Give a supported form and its near miss
one difference, so that a failure shows which detail matters.

## Code that is easy to test

A test that is hard to write shows a problem in the code, not in the test.

- If a test needs a disk, a clock or a replaced module, move that part to the edge and hand
  its result to a plain function (rule 5 of `clean-code`).
- Do not replace a function of the engine with a fake one. The fake keeps passing after the
  real one has changed. Use a small source snippet or model instead.
- Test through the door of a module, such as `analyzeProject`. Then a refactoring does not
  touch the tests. Test an inner function alone only when it has many cases of its own.
- A test does not depend on another test, on the order or on a fixed port.

## Finding what no test reaches

Now and then, and before a release, measure which lines the tests never run:

```
npm install --no-save @vitest/coverage-v8@<version of vitest>
npx vitest run --project fast --coverage --coverage.include='src/**'
```

Read the list of lines, not the percentage. For each line decide: add the missing case, or
delete code that cannot be reached. A line that ran is not yet a line that was checked, so
the number is no goal, and no check requires one. `src/cli/index.ts` shows as not reached,
because only `npm run test:e2e` starts it.

## Fixing a bug

1. Shrink the source that shows it to the few lines that still fail.
2. Add those lines as a case and see it fail for the expected reason.
3. Look at earlier fixes of the same file with `git log --oneline -- <file>`. If one of them
   repaired the same thing, the cause is still there. Usually two places answer one
   question; see "One question, one owner" in `engine-architecture`.
4. Fix the cause, and look for the same mistake in the code next to it.
5. Keep the case, even when it looks odd. Say in its name or in a comment what it protects.

## Random values

Written cases hold only what somebody thought of. When you change how values are read
(`read-json.ts`) or written (`src/generation/csharp/`), also try a few thousand random ones
in a scratch test that you do not commit:

- Build each literal from a list of difficult parts: escapes, number formats, `-0`,
  `1e999`, repeated keys, number-like keys, `__proto__`, empty and nested values.
- For each one, expect either a route or a diagnostic, never both or neither.
- For a route, compare its body with what JavaScript gives: `JSON.stringify` of the
  evaluated literal. Evaluate only text that the test itself made, never a source project.
- Start from a fixed seed and print the literal that fails, so that it can be repeated.
  Then treat it as a bug, as above.

This checks reading. For writing, add the difficult values to `tests/e2e/hard-values.ts`,
because only a running project shows what C# sends.

## Changes that must not change the result

Some changes to a source file mean nothing. Convert the file with and without them, and
expect the same output and the same lines in the report:

- Line endings `\r\n`, as Git writes them on Windows, instead of `\n`.
- A byte order mark (`\ufeff`) at the start of the file.
- Other indentation and quotes, or a trailing comma.

One test over an app with several routes and problems is enough. It needs no expected
output of its own, so it stays right when the output changes.

## Safety tests

- Hash every file in the source folder before and after a conversion. The hashes
  must match.
- Convert into a folder that already holds one of the target files. The run must
  fail and leave that folder unchanged.
- Convert twice into two empty folders. The outputs must be identical.

Write output to a fresh `fs.mkdtemp` folder, never inside `fixtures/`.

## Build test

Run `dotnet build <project> -o <dir>` and assert on the exit code. On failure,
include the compiler output in the assertion message. Target `net10.0`, the
current LTS release.

Also run `dotnet format <project> --verify-no-changes`. It fails when a .NET developer's
editor would lay out the generated code differently. It does not check the length of lines.

## Differential test (13.3, 31.2)

```ts
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";

export interface Observed { status: number; contentType: string | null; body: unknown }

export async function startServer(
  command: string, args: string[], url: string, env: Record<string, string> = {},
) {
  const child = spawn(command, args, { env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  let output = "";
  child.stdout.on("data", (chunk) => { output += chunk; });
  child.stderr.on("data", (chunk) => { output += chunk; });
  await once(child, "spawn"); // rejects when the command does not exist

  const stop = async () => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    const exited = once(child, "exit");
    child.kill();
    await exited;
  };

  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) break;
    try {
      await fetch(url);
      return { stop };
    } catch {
      await delay(100);
    }
  }
  await stop();
  throw new Error(`Server did not start at ${url}\n${output}`);
}

export async function observe(url: string, init?: RequestInit): Promise<Observed> {
  const response = await fetch(url, init);
  const contentType = response.headers.get("content-type");
  const text = await response.text();
  const body = contentType?.startsWith("application/json") && text ? JSON.parse(text) : text;
  return { status: response.status, contentType, body };
}
```

Start both servers, send each request in `requests.json` to both, and compare
the observations with `toEqual`. Also compare the source with the expected
values, so that a broken fixture cannot hide behind two equal errors.

- Start the target with `dotnet <dir>/<Name>.dll --urls http://127.0.0.1:<port>`.
  `dotnet run` starts a child process that can survive `kill()`.
- Stop both servers in `finally` or `afterAll`.
- Compare parsed JSON, not text. Key order and whitespace are not behavior.
- Compare status and content type as well as the body.
- Normalize only documented nondeterministic values, such as generated IDs and
  timestamps, one named field at a time.

## Known Express and ASP.NET Core differences

Checked with Express 4 and 5 and .NET 10. The rows for `"hi"`, `ETag`, `/~` and surrogate
pairs were checked with Express 5 only. The settings in `aspnet-generation` remove the first three.
Each of the others needs a decision in the generator or an entry in the known
limitations.

| Case | Express | ASP.NET Core controller default |
| --- | --- | --- |
| JSON key `Message` | `Message` | `message`, unless `JsonSerializerOptions.PropertyNamingPolicy = null` |
| `res.json(null)` | 200 with body `null` | `Ok(null)` gives 204 with no body |
| `res.json("hi")` | JSON | `Ok("hi")` gives `text/plain` |
| `HEAD` on a GET route | 200 | 405 with `[HttpGet]` only |
| `POST` on a GET-only route | 404 | 405 |
| Unknown route | 404 with an HTML body | 404 with an empty body |
| `If-None-Match` with the current `ETag` | 304 | 200, and no `ETag` is sent |
| Path that starts with `/~` | Served | The application does not start |
| String with half of a surrogate pair | Sent as it is | Sent as `\ufffd` |

Path matching ignores case and a trailing slash in both, by default.

The first row is easy to miss, because fixtures with only lower-case keys pass.
Keep a fixture key that starts with a capital letter.

## Report results honestly (13.4)

Use `Passed`, `Failed`, `Partially Passed`, `Not Testable` or
`Requires Human Review`. List what was not tested. Passing cases are evidence
for those cases only, so never write that the target is fully equivalent.

Never delete, skip or loosen a failing test to get a green run.

## Release gate (39.3, 42.4)

- All fixtures pass, old and new.
- The generated output builds and runs.
- The source is unchanged and unsupported patterns are reported.
- README, changelog and known limitations are updated.
