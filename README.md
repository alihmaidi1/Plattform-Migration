# fmigration

The goal is a command line tool that reads an Express.js + TypeScript project and writes an
ASP.NET Core + C# project that does the same, the way a .NET developer would write it.

**Today it only checks whether a folder is an Express project written in TypeScript.** Its four commands can all be typed, but
`describe`, `plan` and `convert` only say that they are not ready. It cannot convert a project yet. The tool was started again from zero on
2026-12-26, and it grows in small steps.

An older tool, which converted small Express projects, is kept whole on the branch
[`old-tool`](https://github.com/alihmaidi1/Plattform-Migration/tree/old-tool), with its own README. It is not developed any further.

## Install and try it

It needs [Node.js](https://nodejs.org) 22.13 or later, and runs on Windows and Linux. Install it from
[npm](https://www.npmjs.com/package/fmigration):

```
npm install -g fmigration
```

The command `fmigration` then works in every folder. `npm uninstall -g fmigration` removes it again.

| Command | Shows |
| --- | --- |
| `fmigration --version` | The version |
| `fmigration --help` | What can be typed. `fmigration` alone shows the same |
| `fmigration scan <folder>` | Whether the folder is an Express project written in TypeScript |
| `fmigration describe <folder>` | Not ready yet |
| `fmigration plan <folder>` | Not ready yet |
| `fmigration convert <folder> <output>` | Not ready yet |

`describe`, `plan` and `convert` came with version 0.1.1. `npm install -g fmigration` also updates an older version.

Give `scan` the folder that holds the `package.json` of the project:

```
> fmigration scan ./shop
Express project, written in TypeScript.
  express     ^5.1.0
  typescript  ~5.9.2
```

The versions are shown as `package.json` writes them. `scan` reads nothing else yet, and it never changes the project. When the folder does
not fit, it says why and ends with exit code 1:

```
> fmigration scan ./shpo
Error: folder not found.
  /home/me/shpo

Check the path and try again.
```

A command that is not ready checks the folder as `scan` does. When the folder fits, it says so, writes nothing and ends with exit code 1:

```
> fmigration convert ./shop ./shop-net
Error: "convert" is not ready in this version yet.
The folder is a suitable project, and nothing was written. Only the check of the
folder works so far. The roadmap shows what comes next:
  https://github.com/alihmaidi1/Plattform-Migration/blob/main/docs/roadmap.md
```

An error says what is wrong, which value it is about, and what to do next. With an old Node.js, for example:

```
Error: fmigration needs Node.js 22.13.0 or later, but this version is older.
  18.20.8

Install a newer version from https://nodejs.org and run the command again.
```

A command that is written wrong does nothing. The tool names the mistake, helps to correct it and ends with exit code 2:

```
> fmigration --verson
Error: unknown option "--verson".
Did you mean "--version"?

  fmigration --version
```

Ctrl+C stops the tool at once, even while the disk or a network drive does not answer:

```
Stopped. Nothing was written.
```

When something inside the tool breaks, it says that this is not your mistake and where to report it. `--debug` after the command, as in
`fmigration scan ./shop --debug`, also shows the technical details.

The exit code tells a script what happened: `0` for success, `1` for a problem, `2` for a command that is written wrong, `130` for a
stop with Ctrl+C.

## What it will do

Four commands, one for each step. Only the check of the folder works so far:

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
| V0.1 | The command line alone. `scan` only checks whether the folder is a suitable project | Published as [0.1.0](https://www.npmjs.com/package/fmigration) |
| 0.1.1 | All four commands can be typed. Three of them say that they are not ready | [Released](https://github.com/alihmaidi1/Plattform-Migration/releases/tag/fmigration-v0.1.1) |

The [roadmap](https://github.com/alihmaidi1/Plattform-Migration/blob/main/docs/roadmap.md) lists what follows, and [status](https://github.com/alihmaidi1/Plattform-Migration/blob/main/docs/status.md) says what comes next.

## Development

| Command | Does |
| --- | --- |
| `npm ci` | Installs the dependencies; run it first |
| `npm run build` | Builds the command into `dist/` |
| `npm run typecheck` | Checks the types |
| `npm run lint` | Checks the code rules, the layers and the formatting |
| `npm link` | Makes the built command available in every folder, instead of installing it |
| `npm test` | Builds and packs the command and runs the tests |
| `npm run format` | Formats the code |

[`src/README.md`](https://github.com/alihmaidi1/Plattform-Migration/blob/main/src/README.md) shows the layers of the code.

## Licence

[MIT](https://github.com/alihmaidi1/Plattform-Migration/blob/main/LICENSE)
