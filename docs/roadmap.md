# Roadmap

Ali accepted this order on 2026-12-23 (D-025). This file says what
each release adds and in which order. The [specification](spec/README.md) keeps its original text,
and its release files still hold the goals and acceptance criteria. Where the two differ in what
belongs to a release, this file counts.

From V0.2 on, one general converter follows the functions of a route into any file of the project
(D-024). Each later release teaches it something that it does not understand yet. Everything else is
reported with its file and line.

## Overview

| Release | The tool can also convert or do | Moved compared with the specification |
| --- | --- | --- |
| V0.1 | GET routes with fixed JSON. Published | Nothing |
| V0.2 | Published. Functions in any project file, simple conditions, route parameters, request bodies, lists in memory, own middleware, a report that names every file, function and line that runs at the start, basic models, and GET, POST, PUT, PATCH and DELETE. Each source file becomes one C# file | Following functions from V0.5, simple conditions from V0.4, own middleware from V1.6. PATCH is new. DTOs moved to V0.3 (D-035) |
| V0.3 | The output is written as a .NET developer would write it (D-036): DTOs, registered services, and folders for controllers, services, models and DTOs. Routes in `express.Router()` files, and `console.log` | Routers and `console.log` (D-038) are new: no release of the specification names them. DTOs from V0.2 (D-035) |
| V0.4 | Calculations, `<` and `>`, defaults through `??` and `\|\|`, loops, and the operations on lists and text that V0.2 does not need, such as `map` and `sort`. `{ ...req.body }`, `Object.assign` and reading headers (D-038). The behavioral model is versioned and checked against a schema | A small model starts in V0.2 |
| V0.5 | Classes. A route that mixes checks, decisions and responses is split into controller and service, where V0.2 converts it as it stands. Findings are confirmed, inferred or unresolved | Following functions moved to V0.2. Classes are new |
| V0.6 | Prisma with PostgreSQL to EF Core, with `async`, `await`, `try`, `catch` and `throw` | `async`, `await` and errors from V0.7, because routes with Prisma need them. Ali agreed to `try`, `catch` and `throw` on 2026-12-23 |
| V0.7 | Workflows of several steps, the error handler of the app, and jobs that start with the app, such as `startJob()` (D-038) | The error handler from V1.6. Jobs are new |
| V0.8 | Rules for external libraries, and rules of the user's project | The first library rules are new. The specification asks for the rule engine only |
| V0.9 | `validate` compares the source with the result and reports differences and what was not tested | Nothing |
| V1.0 | The whole workflow, feature by feature, with approval, resume and rollback. AI decides on the design where no rule covers a case, and asks before it is written (D-026) | The first use of AI from V1.1 |
| V1.1 | AI explains code whose meaning stayed unresolved | The connection to an AI provider moved to V1.0 |
| V1.2 | AI proposes more tests | Nothing |
| V1.3 | Approved AI decisions become general rules | Deciding where no rule exists moved to V1.0 |
| V1.4 | AI explains a difference that the comparison found, and proposes another decision | Nothing |
| V1.5 | Features that depend on each other, in the right order. V1.0 already keeps approvals and resumes | Nothing |
| V1.6 | Middleware that changes the response or runs after it | The usual forms moved to V0.2 and V0.7 |
| V1.7 | Prisma transactions | Nothing |
| V1.8 | Large projects, by analyzing only what changed | Nothing |
| V2.0 | A second source framework, such as NestJS | Nothing |

A trial version comes to npm after V0.6 and the official one with V1.0. See the
[plan](publishing-plan.md) (D-022). Until V0.8, a library such as `cors` in `app.use(cors())` stops the
conversion of every later route (D-011).

## Slices of V0.2

Each one is a pull request that ends with a comparison with Express:

1. One table of HTTP methods, then POST, PUT, PATCH and DELETE with fixed JSON. A method that a known
   path does not have answers 404, as in Express (D-023).
2. Route parameters, the query and simple conditions. This starts the small behavioral model. A route
   that an earlier pattern hides, such as `/students/top` after `/students/:id`, is reported, because
   ASP.NET Core would choose the other one.
3. Functions in other files: the function of a route, and functions that compute a value.
4. Request bodies and `express.json()` (D-021), with broken JSON and a missing body.
5. Lists in memory with models, and the `student-crud` fixture. The list operations are the
   ones that CRUD needs: `find`, `findIndex`, `filter`, `push` and `splice`. Two pull requests: reading lists, then
   changing them. DTOs moved to V0.3 (D-035).
6. Own middleware on a route and with `app.use(...)`, when it answers or calls `next()` (D-032), and
   other functions that get `req` or `res`, such as `sendNotFound(res)` (D-033). Two pull requests, in this order.
7. An inventory of the project (D-034), so that nothing is left out in silence. The tool starts at the file of the app, as
   Node.js does, and gives every file, function and line that runs at the start one result: converted, not
   converted, or not used. It names a call such as `startJob()` in `app.ts` and a file that nothing
   imports. A job that starts with the app is converted in V0.7 (D-038).

## Slices of V0.3

Ali approved this plan on 2026-12-24. Each slice is a pull request that Ali reviews:

1. The decisions, the skills and the list of accepted differences in the tests (D-036, D-037, D-038). The output
   does not change.
2. DTOs instead of reading the body by hand, where the code shows the types of the fields (D-039).
3. Values of the path and the query as ASP.NET Core reads them, and a simpler `Program.cs`. A method that a known path does
   not have then answers 405.
4. Data in memory and functions as registered services, with a lock around each change.
5. Files with `express.Router()`. Each router becomes a controller.
6. `console.log` as `ILogger`.

The aim is an output without the folder `Support/`. Slices 2 to 4 also take habits of JavaScript and Express out of the
model, as `canonical-model` lists them.

The acceptance criteria of V0.3 ask that the behavior tests of V0.1 and V0.2 pass. They pass when each request gets the
answer of Express or the one in the list of accepted differences.

## The role of AI

Rules convert everything that they cover. Where no rule covers a case, AI is responsible for the
architecture and design decision (D-026).

- **It decides** where code goes, how a large function is divided, which pattern fits, and what
  replaces a library without a rule.
- **It never decides** what the project does. Answers, data and the database stay as in the source.
- **The user is asked** before a decision is written to the output, and sees the decision, its reason,
  the alternatives, the line in the source and the result of the checks.

How it works:

- It starts in V1.0, because it needs the rules of V0.8 to know what they do not cover, and the
  comparison of V0.9 to check the result.
- A decision is tried in a temporary copy first. The project has to build and answer like Express.
  After a limited number of attempts the case stays unresolved in the report. What the comparison
  cannot see, such as whether an email arrives, is named in the question.
- An approved decision is saved as a rule of the user's project. The same case is then not asked again,
  and the next run gives the same result.
- Without an AI provider, or when nobody can answer, the case is reported and not converted. The rest
  works as before.

Example: a route saves an order and sends an email with a library that has no rule. Rules convert the
saving and the response. AI decides on a separate `EmailService.cs`, because three places send email,
and the tool asks before it writes the file.

## In no release

These are reported until Ali decides to add them:

- Projects in JavaScript.
- HTML pages, such as EJS and Pug.
- Databases and data libraries other than Prisma with PostgreSQL.
- WebSocket and GraphQL.
- Code that is known only at run time, such as a computed file name.
