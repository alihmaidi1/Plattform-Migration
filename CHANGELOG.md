# Changelog

What changed for users in each version of `fmigration`, the newest first.

Versions 0.1.0 and 0.2.0 on GitHub belong to the old tool. Their entries are in its
[changelog](https://github.com/alihmaidi1/Plattform-Migration/blob/old-tool/CHANGELOG.md).

## 0.1.1 - 2026-12-26

All four commands of the tool can now be typed. Only the check of the folder works so far. **It does not convert a project yet.**

- `fmigration describe <folder>`, `plan <folder>` and `convert <folder> <output>` are new. Their work is not built: each one checks the folder as
  `scan` does, says that it is not ready, writes nothing and ends with exit code 1. The help marks them with "(not ready yet)".
- `convert` takes two folders, the project and the one for the new project. When one is missing, the message shows an example with both.
- `scan` gives the same answers as in 0.1.0.

```
> fmigration plan ./shop
Error: "plan" is not ready in this version yet.
The folder is a suitable project, and nothing was written. Only the check of the
folder works so far. The roadmap shows what comes next:
  https://github.com/alihmaidi1/Plattform-Migration/blob/main/docs/roadmap.md
```

Not supported yet:

- Everything behind `describe`, `plan` and `convert`. `convert` does not look at its output folder either.
- Reading the code, and searching a monorepo, as in 0.1.0.

Tested on Linux with Node.js 22.13 and 26, and on Windows with Node.js 26. All four commands were also tried on two open source projects, with
Express 4.18, on Linux.

## 0.1.0 - 2026-12-26

The first version of the new tool. It answers one question: is this folder an Express project written in TypeScript? **It does not convert
a project yet.**

- `fmigration scan <folder>` shows the versions of Express and TypeScript that `package.json` asks for. When the folder does not fit, it says
  why and what to do next.
- A command that is written wrong runs nothing and gets a suggestion.
- Ctrl+C stops the tool at once and says what happened to the files.
- The exit code tells a script what happened: `0` success, `1` a problem, `2` a wrong command, `130` a stop with Ctrl+C.
- The project is only read, never changed.

Not supported yet:

- Reading the code. `scan` looks only at `package.json` and for a `tsconfig.json`, so a JavaScript project that has TypeScript for its tools
  passes too.
- Searching a monorepo. Give the folder of the Express part.
- `describe`, `plan` and `convert`.

Tested on Linux with Node.js 22.13 and 26, and on Windows with Node.js 26. Also tried on two open source projects, with Express 4.18.
