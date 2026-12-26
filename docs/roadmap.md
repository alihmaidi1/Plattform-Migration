# Roadmap

What each release teaches the tool, and in which order (D-045). V0.1 is agreed. **The later releases are the current plan, and
Ali is still reviewing them.** Where the [specification](spec/README.md) has another order, this file counts.

## The parts of the tool

```
Source Adapters -> Analysis Engine -> Canonical Model -> Rule Engine | AI Engine -> Code Generators -> Verification Engine
```

The command line stands around these parts and has no logic. [`src/README.md`](../src/README.md) shows where the code goes.

## Releases

| Release | The tool learns | Command |
| --- | --- | --- |
| V0.1 | The command line alone: help, version, clear errors, exit codes, Ctrl+C, Windows. Is this folder a suitable project? | `scan` |
| V0.2 | A map of the whole project. No file is left out | `scan` |
| V0.3 | The routes | `scan` |
| V0.4 | Tables, their relations and the names of the settings | `scan` |
| V0.5 | The parts of the source project as they are | `scan` |
| V0.6 | A proposed shape for the new project, with a reason for each decision | `plan` |
| V0.7 | The developer changes the shape or one part, and the choice is saved | `plan` |
| V0.8 | Claude proposes an answer where no rule covers a question about the shape | `plan` |
| V0.9 | A description of what one route does | `describe` |
| V0.10 | Claude explains code that the rules do not know | `describe` |
| V0.11 | An empty .NET project that builds | `convert` |
| V0.12 | The first converted route | `convert` |
| V0.13 | Comparing the answers with Express. This is our own test, not a command | |
| V0.14 | A route that needed Claude | `convert` |
| V0.15 | Checking that the written code is clean | `convert` |
| V0.16 | Adding data, with checks of the input | `convert` |
| V0.17 | Changing data, and who may do it | `convert` |
| V0.18 | Writing one folder per operation | `convert` |
| V0.19 | Deleting, and code that several routes share | `convert` |
| V0.20 | Lists with search, order and pages | `convert` |
| V0.21 | A record that belongs to another one | `convert` |
| V0.22 | Linking two records | `convert` |
| V0.23 | Suggestions for Domain-Driven Design, from evidence in the code | `plan` |
| V0.24 | Writing Clean Architecture | `convert` |
| V0.25 | Outside services, start and stop, then a run on a project that was never seen | `convert` |
| V0.26 | A second target, FastAPI, to prove that the layers are separate | `convert` |

## What always holds

- Each release has one job and does not lean on a later one.
- Each release is tried on two open source projects, and on a small shop of our own where they have no example (D-044):
  [node-express-realworld-example-app](https://github.com/gothinkster/node-express-realworld-example-app) and
  [prisma-express-typescript-boilerplate](https://github.com/antonio-lazaro/prisma-express-typescript-boilerplate).
- Each release is published on npm (D-043).
- Rules come first. Claude helps only where no rule covers a case, and the tool asks before it writes such an answer (D-026).
