---
name: cli-behavior
description: How the migration command behaves for the person or script that runs it. Use when writing or changing code under src/cli/, adding a command or option, wording an error, or choosing what is printed and which exit code is used.
---

# How the command behaves

Applies to `src/cli/`. What the command prints and how it ends are used by people and by
scripts, so they are part of the product and are tested like it.

## An error says what to do next

An error names what was wrong, with the value that the user typed, and gives the next step
when there is one.

```
Wrong: error: too many arguments. Expected 0 arguments but got 3: convrt, a, b.

Right: error: unknown command 'convrt'
       (Did you mean convert?)
```

- Let Commander find wrong commands, options and arguments. Do not write your own check for
  what it already reports.
- Check the folders before the work starts, so that a mistake costs no time.
- Say what happened to the files: "Nothing was written" is what the user wants to know first.
- Do not show a stack trace for a mistake of the user. `StopError` is for that.
- Wrap only steps that touch the user's files in `stopOnDiskError`. The same error while
  reading a template of the tool is a fault of the tool.

## Results and errors use different outputs

| Output | Gets |
| --- | --- |
| Standard output | What the user asked for: the report, the help, the version |
| Standard error | Why the command stopped |

Then `migration convert a b > report.txt` saves the report, and an error is still seen.
Unsupported routes belong to the report. They are a result, not an error of the command.

## Exit codes

| Code | Means | Example |
| --- | --- | --- |
| 0 | The command did its work, even when the report lists problems (D-012) | One route converted, two reported |
| 1 | The user has to change something | Wrong folder, a file that already exists, no route to convert, a full disk |
| 2 | The tool itself failed (D-014) | An unexpected exception |

- Code 2 prints the stack trace, says that it is a fault of the tool, and names the source
  file that was read when it is known.
- Set `process.exitCode` and let the program end. `process.exit()` can cut off output that is
  not written yet.
- A new code needs a decision, because scripts depend on it.

## The reader may leave early

In `migration convert a b | head -1`, `head` closes the pipe before the report ends. Writing
then fails with `EPIPE`. That is not an error of the conversion, so ignore this one code on
standard output and throw every other error again.

## A failed run leaves no half result

When writing stops, remove the files that this run has written. Otherwise the next run sees
them as files of the user and stops. Never remove a file that this run did not create.

## Before adding a command or an option

- Check section 18 of the specification and the current release. Commands for later releases
  wait.
- An option needs a user who needs it now. A default that is right for everybody is better.
- Describe each argument in the help, and update the README in the same change.

## Tests

Test each message, output and exit code through `tests/cli/run.ts`. What depends on the real
process, such as a closed pipe or code 2, needs the built command; see `migration-testing`.
