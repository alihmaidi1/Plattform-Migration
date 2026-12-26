---
name: cli-behavior
description: How the fmigration command behaves for the person or script that runs it. Use when writing or changing code under src/cli/, adding a command or option, wording an error, or choosing what is printed and which exit code is used.
---

# How the command behaves

Applies to `src/cli/`. What the command prints and how it ends are used by people and by scripts, so they are part of the
product and are tested like it. The command line has no logic of its own; `engine-architecture` says where it ends.

## Commands (D-041)

`scan`, `describe`, `plan` and `convert`, in this order, and no others. All four can be typed since D-051, although not all of them work.

A command whose work is not built says so and never invents a result. The engine checks the folder first, so a wrong folder gets its own message.
Then `run-request.ts` answers that the step is not ready, nothing is written, and the code is 1. The help says "(not ready yet)" behind it.
The release that builds the work removes both.

## An error says what to do next

An error names what was wrong, with the value that the user typed, and gives the next step.

```
Error: unknown command "scna".
Did you mean "scan"?

  fmigration scan ./shop
```

One value stands inside the first line. Longer ones, such as paths, and several of them get a line each, and then an empty line follows:

```
Error: "scan" takes one folder, but got 2.
  ./shop
  ./photos

If one path has a space in it, put it in quotes:
  fmigration scan "./my shop"
```

- Messages are in English, in plain words.
- Let Commander find wrong commands, options and arguments. Do not write your own check for what it already finds.
  `report-wrong-command.ts` puts what it found into our words.
- A suggestion is never run by itself.
- Say what happened to the files. That is what the user wants to know first.
- Show the full path that was searched when a folder is missing.
- Do not show a stack trace, unless the user asked for it with `--debug`. Every command that uses the engine has this option.

## One place prints

A command passes an `Outcome` from `src/cli/outcome.ts` to `end`, see `add-commands.ts` and `run-step.ts`. Only `showOutcome` prints it and gives the exit code. Do not call `console`
or write an exit code anywhere else in `src/cli/`. An old Node.js loads `show-outcome.ts` too, so it must not import a package.

## Results and errors use different outputs

| Output | Gets |
| --- | --- |
| Standard output | What the user asked for: the report, the help, the version |
| Standard error | Why the command stopped |

Then `fmigration scan ./shop > report.txt` saves the report, and an error is still seen. What the tool did not understand
belongs to the report. It is a result, not an error.

Colors disappear when the output is no terminal, or when the user turns them off with `NO_COLOR`.

## Exit codes (D-041)

| Code | Means | Example |
| --- | --- | --- |
| 0 | The command did its work, even when the report lists things that it did not understand | A project was scanned |
| 1 | The command was right, but something stopped the work | A missing folder, or a fault of the tool |
| 2 | The command itself is written wrong | An unknown command, a missing or extra argument |
| 130 | The user stopped it with Ctrl+C | |

- A fault of the tool says that it is not the user's mistake and how to report it.
- Commander ends with 1 for a wrong command. `run-command.ts` turns that into 2. Help and version stay 0.
- Set 130 in the code. The code that Node.js gives by itself does not hold on Windows.
- Set `process.exitCode` and let the program end. `process.exit()` can cut off output that is not written yet.
- A new code needs a decision, because scripts depend on it.

## The reader may leave early

In `fmigration scan ./shop | head -1`, `head` closes the pipe before the report ends. Writing then fails with `EPIPE`. That is no
error of the tool, so `index.ts` ignores this one code on standard output. Every other one, such as a full disk, is a problem with code 1.
`console.log` hides both, so without that listener a lost report would look like a success.

## A stopped run leaves no half result

A command calls the engine only through `run-engine.ts`, which runs it in a process of its own (D-048). In the same process, Ctrl+C would
wait until the engine is done.

When writing stops, remove the files that this run has written, and never a file that it did not create. This starts with the first
command that writes.

## Before adding a command or an option

- A new command needs a decision. The [roadmap](../../../docs/roadmap.md) says when the work behind each of the four comes.
- An option of work that is not built waits for that work. An option needs a user who needs it now. A default that is right for everybody is better.
- Describe each argument in the help, and update the README in the same change.

## Tests

Test each message, output and exit code. What depends on the real process, such as Ctrl+C, a closed pipe or an exit code, needs the
built command; see `migration-testing`.
