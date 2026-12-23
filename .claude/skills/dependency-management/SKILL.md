---
name: dependency-management
description: When and how to add, update or remove an npm package, and how to keep the lockfile and supported versions right. Use when changing package.json or package-lock.json, choosing a library, updating TypeScript, Node.js or a tool, or handling a vulnerability report.
---

# Dependencies

Each package is code that nobody here wrote, and that every user of the tool installs. A
package has to earn its place.

`engine-architecture` says which folder may import which package, and `npm run lint` checks
it. This skill covers which packages there are.

## Before adding a package

Stop at the first answer that is enough:

1. Does Node.js do it? `node:util`, `node:path` and `structuredClone` replace many packages.
2. Does a package that is already here do it? The compiler reads JSON with positions, for
   example.
3. Would it be a few clear lines with a test? Write them.
4. Otherwise look for a package, and check it:

| Question | Where to look |
| --- | --- |
| Does its licence allow use in this tool? MIT, ISC, BSD and Apache-2.0 do. Ask Ali about any other | `npm view <name> license` |
| Is it maintained? | `npm view <name> time.modified`, and its open issues |
| How much comes with it? | `npm view <name> dependencies` |
| Does it run code while it is installed? | `npm view <name> scripts`, for `preinstall`, `install` and `postinstall` |
| Does it support our oldest Node.js? | `npm view <name> engines` |

Compare the exact name with the project's own page. Packages with almost the same name are a
known attack.

A package that `src/` imports is a decision for `docs/decisions.md`, with the alternative
that was rejected. For a tool that only developers use, the pull request says why.

## `dependencies` or `devDependencies`

- `dependencies` holds what the built command needs. Users install it.
- `devDependencies` holds everything else, such as tests, lint and types.

`npm run lint` fails when `src/` imports a development package.

## Versions

- Use `^` by default. Use `~` or an exact version when a small update can change results: the
  compiler (D-003) and the formatter.
- Commit `package-lock.json` with every change to `package.json`, and never edit it by hand.
- `npm ci` installs exactly what the lockfile says. Use `npm install` only to change a
  dependency.
- The versions of the generated project, such as `net10.0`, are not npm dependencies. They
  belong to `aspnet-generation`.

## Updating

- A major update gets its own pull request, with nothing else in it. Read its list of
  breaking changes first, and name in the pull request the ones that concern us.
- Smaller updates can go together in one pull request.
- Run every check, also `npm run test:e2e`. An update of `typescript` can change what is
  read, so compare the report and the output as well.
- Do not take a version in its first days unless it fixes a vulnerability. Bad releases are
  usually found and removed quickly.
- `npm outdated` lists what is behind. Being behind is not a problem by itself. TypeScript
  stays at 6.0 on purpose (D-003), and `@types/node` stays at our oldest Node.js line, so
  that code cannot use a function that is missing there.

## Vulnerabilities

Run `npm audit` before every release and after every change to a dependency.

- In `dependencies`: fix it before the release.
- In `devDependencies`: judge whether it can reach us, and write the answer in the pull
  request.
- Do not run `npm audit fix --force`. It installs major updates without anybody reading them.

## Removing

When the last import of a package goes, remove the package in the same pull request.
