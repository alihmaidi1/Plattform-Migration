# fmigration

The goal is a command line tool that reads an Express.js + TypeScript project and writes an
ASP.NET Core + C# project that does the same, the way a .NET developer would write it.

**Today it does nothing yet.** The tool was started again from zero on 2026-12-26. This repository holds the
base for it: the layers of the code, the checks that guard them, the documents and the plan. There is no command to run.

An older tool, which converted small Express projects, is kept whole on the branch
[`old-tool`](https://github.com/alihmaidi1/Plattform-Migration/tree/old-tool), with its own README. It is not developed any further.

## What it will do

Four commands, one for each step. None of them works yet:

| Command | Answers |
| --- | --- |
| `fmigration scan ./shop` | What is in the project? |
| `fmigration describe ./shop` | What does each part do? |
| `fmigration plan ./shop` | What will the new project look like? |
| `fmigration convert ./shop ./shop-net` | Writes the new project |

The source project is only read, never changed. What the tool does not understand is reported with its file and
line, never guessed.

## Progress

| Release | Adds | State |
| --- | --- | --- |
| Base | Layers, checks and documents, without a command | Ready |
| V0.1 | The command line alone. `scan` only checks whether the folder is a suitable project | Not started |

The [roadmap](docs/roadmap.md) lists what follows, and [status](docs/status.md) says what comes next.

## Development

Requires [Node.js](https://nodejs.org) 22.13 or later.

| Command | Does |
| --- | --- |
| `npm ci` | Installs the dependencies; run it first |
| `npm run typecheck` | Checks the types |
| `npm run lint` | Checks the code rules, the layers and the formatting |
| `npm test` | Runs the tests |
| `npm run format` | Formats the code |

[`src/README.md`](src/README.md) shows the layers of the code.
