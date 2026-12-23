# Roadmap

**Proposed on 2026-12-23. Ali reviews the order before V0.2 starts (D-025).** This file says what
each release adds and in which order. The [specification](spec/README.md) keeps its original text,
and its release files still hold the goals and acceptance criteria. Where the two differ in what
belongs to a release, this file counts once the order is accepted.

From V0.2 on, one general converter follows the functions of a route into any file of the project
(D-024). Each later release teaches it something that it does not understand yet. Everything else is
reported with its file and line.

## Overview

| Release | The tool can also convert or do | Moved compared with the specification |
| --- | --- | --- |
| V0.1 | GET routes with fixed JSON. Published | Nothing |
| V0.2 | Functions in any project file, simple conditions, route parameters, request bodies, lists in memory, own middleware, basic models and DTOs, and GET, POST, PUT, PATCH and DELETE. Each source file becomes one C# file | Following functions from V0.5, simple conditions from V0.4, own middleware from V1.6. PATCH is new |
| V0.3 | Routes in `express.Router()` files. The output is organized into folders for controllers, services, models and DTOs, and services are registered | Routers are new: no release of the specification names them |
| V0.4 | Calculations, loops, and the operations on lists and text that V0.2 does not need. The behavioral model is versioned and checked against a schema | A small model starts in V0.2 |
| V0.5 | Classes. A route that mixes checks, decisions and responses is split into controller and service, where V0.2 converts it as it stands. Findings are confirmed, inferred or unresolved | Following functions moved to V0.2. Classes are new |
| V0.6 | Prisma with PostgreSQL to EF Core, with `async` and `await` | `async` and `await` from V0.7, because every Prisma call needs them |
| V0.7 | Workflows of several steps, `try`, `throw` and the error handler of the app | The error handler from V1.6 |
| V0.8 | Rules for external libraries, and rules of the user's project | The first library rules are new. The specification asks for the rule engine only |
| V0.9 | `validate` compares the source with the result and reports differences and what was not tested | Nothing |
| V1.0 | The whole workflow, feature by feature, with approval, resume and rollback | Nothing |
| V1.1 | AI proposes a meaning for code that stayed unresolved | Nothing |
| V1.2 | AI proposes more tests | Nothing |
| V1.3 | AI proposes a rule where none exists | Nothing |
| V1.4 | AI explains a difference that the comparison found | Nothing |
| V1.5 | Features that depend on each other, in the right order. V1.0 already keeps approvals and resumes | Nothing |
| V1.6 | Middleware that changes the response or runs after it | The usual forms moved to V0.2 and V0.7 |
| V1.7 | Prisma transactions | Nothing |
| V1.8 | Large projects, by analyzing only what changed | Nothing |
| V2.0 | A second source framework, such as NestJS | Nothing |

A trial version comes to npm after V0.6 and the official one with V1.0. See the
[plan](publishing-plan.md) (D-022).

## Slices of V0.2

Each one is a pull request that ends with a comparison with Express:

1. One table of HTTP methods, then POST, PUT, PATCH and DELETE with fixed JSON. A method that a known
   path does not have answers 404, as in Express (D-023).
2. Route parameters, the query and simple conditions. This starts the small behavioral model. A route
   that an earlier pattern hides, such as `/students/top` after `/students/:id`, is reported, because
   ASP.NET Core would choose the other one.
3. Functions in other files.
4. Request bodies and `express.json()` (D-021), with broken JSON and a missing body.
5. Lists in memory with models and DTOs, and the `student-crud` fixture. The list operations are the
   ones that CRUD needs: `find`, `findIndex`, `filter`, `push` and `splice`.
6. Own middleware on a route and with `app.use(...)`, when it answers or calls `next()`.

A DTO describes the values that a request normally holds. It must not reject what Express accepts
(D-023).

## Conflicts that need a decision

Both come from something that is needed before the release that brings it:

- **`try` and `catch` come in V0.7, but Prisma in V0.6.** Routes that use a database usually wrap their
  calls in `try`, so V0.6 would report most of them. Proposal: move `try`, `catch` and `throw` to V0.6.
- **The trial version comes after V0.6, but rules for libraries in V0.8.** Until then `app.use(cors())`
  is not supported, and every later route is left out (D-011). Many real projects would give nothing.
  Proposal: publish the trial version after V0.8. This would change D-022.

## In no release

These are reported until Ali decides to add them:

- Projects in JavaScript.
- HTML pages, such as EJS and Pug.
- Databases and data libraries other than Prisma with PostgreSQL.
- WebSocket and GraphQL.
- Code that is known only at run time, such as a computed file name.
