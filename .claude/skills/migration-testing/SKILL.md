---
name: migration-testing
description: How to test fmigration with Vitest, from a single function to the built command, on Linux and Windows. Use when adding or changing a test or a sample project, fixing a bug, or deciding at which level something is tested.
---

# Testing the tool

Nothing works until a test or a command showed it. The part about comparing the new project with Express is written with V0.13.

## Levels

| Level | Proves | Where |
| --- | --- | --- |
| Layers | The checks refuse a wrong import or word | `tests/architecture/` |
| Engine | A request gives the expected result or problem, without a command line | `tests/engine/`, from V0.1 on |
| Command | The command prints and ends as `cli-behavior` says | `tests/cli/`, from V0.1 on |
| Built command | The same, as a real process | A few tests, because each one starts Node.js |
| Installed package | What users get from npm holds the right files, installs and runs | `tests/package/` |

Write most cases at the engine level.

## The built command

A test that calls functions does not see what happens to a real process. `tests/build.ts` packs the tool as publishing does before
every run of the tests. This also builds the command, so it is never an old one. Start it with `spawn` for these cases:

- Standard output that is closed early.
- Ctrl+C, and its exit code.
- An unexpected exception, with its exit code.

`tests/package/` installs the packed file and starts the command that npm puts in the path. Use it for what depends on the package:

- A file that is started by its path and not imported, such as `engine-process.js`. No import shows that it is missing.
- A new file that users need. Add it to `files` in `package.json` and to the list in the test.

## Windows

Users run the tool on Windows, so it has to pass its tests there as well as on Linux. When you write code or a test:

- Build paths with `join` and compare them with `join`. Paths inside a report always use `/`.
- Try a path with a space and one with Arabic letters.
- Two names that differ only in case are the same file.
- Link folders in tests with the type `"junction"`, which needs no special rights.
- Do not call `sh` or tools such as `head`. Write the step in Node.js.
- Stop a started program before you delete its folder. Windows does not delete files in use.

If a case cannot exist on Windows, skip it with `it.skipIf(process.platform === "win32")` and say why in its name, so that the
report shows it.

## Sample projects

- Write a small one in the test when a few files are enough, in a fresh `fs.mkdtemp` folder.
- A larger one goes to `fixtures/`. Do not edit it to make a test pass.
- Expected values come from the real behavior of the source. Never copy them from the output of the tool.
- Every release is also tried on both trial projects of the [roadmap](../../../docs/roadmap.md) (D-044). Do not copy them into the repository.

## Cases for everything new

1. The supported form, plus each accepted variation.
2. Near misses that must be reported, checked by reason, file and line.
3. Look-alikes that must give nothing, such as `map.get("/x")` when routes are read.

Compare the complete result of a case. A test that only looks for one expected entry misses a second, wrong one. Give a
supported form and its near miss one difference, so that a failure shows which detail matters.

A check that passes for everything proves nothing. For each check, also test one thing that it has to refuse.

## Code that is easy to test

A test that is hard to write shows a problem in the code, not in the test.

- If a test needs a disk, a clock or a replaced module, move that part to the edge and hand its result to a plain function.
- Do not replace a function of the engine with a fake one. The fake keeps passing after the real one has changed.
- Test through the door of a folder. Then a refactoring does not touch the tests.
- A test does not depend on another test, on the order or on a fixed port.

## Fixing a bug

1. Shrink what shows it to the few lines that still fail.
2. Add those lines as a case and see it fail for the expected reason.
3. Look at earlier fixes of the same file with `git log --oneline -- <file>`. If one of them repaired the same thing, the cause
   is still there. Usually two places answer one question; see "One question, one owner" in `engine-architecture`.
4. Fix the cause, and look for the same mistake in the code next to it.
5. Keep the case, even when it looks odd. Say in its name or in a comment what it protects.

## Random values

Written cases hold only what somebody thought of. When code reads or writes values, also try a few thousand random ones in a scratch
test that you do not commit. Build them from difficult parts, start from a fixed seed, and print the one that fails.

## Changes that must not change the result

Read a sample project with and without these changes, and expect the same report: line endings `\r\n`, a byte order mark (`\ufeff`) at
the start of a file, other indentation and quotes, a trailing comma.

## Safety tests

- Hash every file in the source folder before and after a run. The hashes must match.
- Once the tool writes: a folder that already holds one of the files stays unchanged, a stopped run leaves nothing behind, and two runs into
  two empty folders give the same files.

## Finding what no test reaches

```
npm install --no-save @vitest/coverage-v8@<version of vitest>
npx vitest run --coverage --coverage.include='src/**'
```

The count does not see the built command, which runs as its own process, so most of `src/cli/` shows 0. Tests about missing permissions are skipped
for an administrator.

Read the list of lines, not the percentage. For each line decide: add the missing case, or delete code that cannot be reached.

## Report results honestly

List what was not tested. Passing cases are evidence for those cases only. Never delete, skip or loosen a failing test to get a green run.
