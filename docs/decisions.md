# Decisions

## D-001: Work uses the skills in this repository, not the ASP.NET account skills

- Date: 2026-12-23
- Status: Accepted
- Context: Ali's account has ASP.NET skills built on Carter and MediatR. The
  specification asks for controllers (V0.1 and V0.3).
- Decision: Use only the five skills in `.claude/skills/`. Do not use
  `architecture-patterns`, `ddd-patterns`, `testing-patterns` or
  `database-optimization` here.
- Reason: The account skills would steer the generated code to a different
  structure from the one the specification describes.
- Consequence: Guidance for ASP.NET generation, the canonical model and Prisma
  to EF Core is added as new skills when a release needs it.

## D-002: The specification is read from short files in `docs/spec/`

- Date: 2026-12-23
- Status: Accepted
- Context: The specification is a 64-page PDF. Reading all of it for each task
  is slow and fills the context.
- Decision: Keep one file per section and one per release, with the wording
  unchanged.
- Reason: A section number leads straight to its file. Summaries were rejected
  because they could drop a requirement.
- Consequence: A new version of the PDF means updating these files in the same
  change.

## D-003: The engine uses the TypeScript 6.0 compiler API

- Date: 2026-12-23
- Status: Accepted
- Context: The specification requires the TypeScript Compiler API but names no
  version. TypeScript 7 has a new and different API.
- Decision: Pin `typescript` to `~6.0.3`.
- Reason: `ts.createProgram` is not available from the `typescript` entry point
  in 7.1, and most documentation covers the 6.0 API.
- Consequence: Moving to 7.x later means rewriting code in `src/analysis/`,
  which is the only folder that imports `typescript`.

## D-004: Generated projects target .NET 10

- Date: 2026-12-23
- Status: Accepted
- Context: The specification asks for a supported .NET SDK but names no version.
- Decision: Generate projects for `net10.0`.
- Reason: It is the current long-term support release.
- Consequence: Users need the .NET 10 SDK to build the output.

## D-005: The engine uses npm and needs Node.js 22.12 or later

- Date: 2026-12-23
- Status: Accepted
- Context: The specification asks for a supported Node.js LTS version but names
  no version or package manager.
- Decision: Use npm. Support Node.js 22.12 and later, and check pull requests on
  22 and 26.
- Reason: npm comes with Node.js. Vitest 5 and Commander 15 need at least 22.12,
  and 26 is the active LTS line. pnpm was rejected because one package gains
  little from it.
- Consequence: Node.js 22 reaches its end of life on 2027-04-30. Raise the
  minimum then.

## D-006: ESLint, Prettier and dependency-cruiser check every pull request

- Date: 2026-12-23
- Status: Accepted
- Context: The code is written over many sessions. Rules that exist only in a
  skill can be missed, and the engine has almost no code yet to bring in line.
- Decision: `npm run lint` runs the three tools, and pull requests run it. The
  `clean-code` skill, the sixth skill in `.claude/skills/`, covers what they
  cannot check. Size and complexity limits apply to `src/` only.
- Reason: A failing check stops a problem before it is merged. General skills for
  SOLID or design patterns were rejected because they push toward layers that the
  current release does not need.
- Consequence: Development needs Node.js 22.13 or later because of ESLint 10. The
  built command still supports 22.12 (D-005).

## D-007: Missing skills, the review agent and the fixture rule are added when due

- Date: 2026-12-23
- Status: Accepted
- Context: Later work needs guidance that does not exist yet. Written before there
  is code to base it on, it would have to be rewritten.
- Decision: Add each item at the point below, without asking Ali again.

  | Item | Kind | Due |
  | --- | --- | --- |
  | `aspnet-generation` | Skill: shape of the generated C#, such as controllers, names, folders and matching JSON | Before the slice that generates C#, the second of V0.1 |
  | Specification reviewer | Read-only agent in `.claude/agents/` that compares code with the specification | After the first V0.1 slice is merged |
  | Edit block on `fixtures/hello-api/` | Deny rule in `.claude/settings.json` | Once Ali approves `hello-api`. Cloud threads ignore the rule, so also check its changes in the pull request |
  | `release-check` | Skill: release gates and acceptance criteria | Before V0.1 is released |
  | `canonical-model` | Skill: design and versioning of the behavioral model | Start of V0.4 |
  | `prisma-to-efcore` | Skill: Prisma schema and queries to EF Core | Start of V0.6 |

- Reason: Ali chose this over writing them all now. A second agent that checks
  behavior was dropped because the differential tests cover it.
- Consequence: Each item goes through a pull request like any other change. An
  item that is not in this table still needs Ali's agreement.

## D-008: Ten rules keep the engine readable, and `src/analysis/` is split into folders

- Date: 2026-12-23
- Status: Accepted
- Context: Ali found the code of the first slice hard to follow, although it passed
  every check. The analysis was nine files side by side, failures had several shapes
  and messages sat inside the logic. Ali named the developerFolio project, with a
  folder per feature and a file per step, as the model.
- Decision: Follow the ten rules in the `clean-code` skill. Split `src/analysis/`
  into `project`, `express`, `routes` and `problems`, as described in
  `engine-architecture`. Tools check the imports and the disk access of rules 3, 4
  and 5, and `spec-reviewer` checks the rest.
- Reason: Size and complexity limits do not measure whether code is easy to
  understand. A separate skill was rejected because its rules would overlap with the
  two that exist. MediatR, endpoints and an interface per service were not taken
  over: they suit a server that answers many requests, not a tool that runs steps in
  order.
- Consequence: Folders are imported only through their `index.ts`, so each new folder
  needs one. `src/cli/index.ts` is the exception, because it starts the program.

## D-009: Generated code uses one controller per first path segment and anonymous objects

- Date: 2026-12-23
- Status: Accepted
- Context: The specification asks for a project file, `Program.cs` and controllers in
  V0.1, but not how to group routes, name them or write the static JSON.
- Decision: Routes that share the first path segment share a controller. Each action
  has the full path and a comment with its source line. JSON is written as anonymous
  objects, with a dictionary only for keys that C# cannot express. Three settings in
  `Program.cs` keep the JSON as Express sends it. The `aspnet-generation` skill has the
  details.
- Reason: It looks like hand-written ASP.NET Core code. JSON as raw text would be exact
  but hard to edit, dictionaries everywhere are harder to read, and DTO classes belong to
  V0.2.
- Consequence: V0.2 and V0.3 add DTOs and services, and may replace the anonymous
  objects.

## D-010: Every release ends with a review of the skills

- Date: 2026-12-23
- Status: Accepted
- Context: A skill stays useful after its stage, because later work returns to the same
  code. One that no longer matches the code is harmful, since Claude follows it anyway.
- Decision: The `release-check` skill (D-007) includes a step that goes through every
  skill in `.claude/skills/` and does one of these:
  - Keep it when it still matches the code, even if the release did not use it.
  - Update it when the code has changed and it describes something old.
  - Merge it when another skill has the same rules.
  - Delete it when the part it explains is gone from the project.
- Reason: Deleting a skill when its stage ends was rejected. An unused skill costs
  almost nothing, because only its name and description are loaded until it is needed.
- Consequence: A release is not finished until this review is done. Git keeps deleted
  skills.

## D-011: A route that earlier unsupported code may affect is not converted

- Date: 2026-12-23
- Status: Accepted
- Context: The engine reported `app.use(checkLogin)` but still read the route after it.
  The generated project would have served that route without the login check.
- Decision: Report such a route as `affected-route` and do not convert it. When the order
  or the path cannot be known, assume that the route is affected.
- Reason: A missing route is noticed, while an open one may not be. Converting it with a
  warning was rejected, because the generated project runs without anybody reading the
  report.
- Consequence: Fewer routes are converted from projects that use middleware, even harmless
  middleware such as `express.json()`. V1.6 adds middleware patterns.

## D-012: `convert` succeeds when it converts at least one route

- Date: 2026-12-23
- Status: Accepted
- Context: The specification does not say how a script can see that some routes were not
  converted.
- Decision: The exit code is 0 when files were written, even if the report lists problems.
  It is 1 when nothing was written: no route to convert, a conflict or a wrong folder.
- Reason: Almost every real project has unsupported routes, and a partial result is the
  normal case. Failing on every problem was rejected, because it looks like a crash.
- Consequence: A script that needs every route must read the report.

## D-013: Lessons from other projects go into the existing skills

- Date: 2026-12-23
- Status: Accepted
- Context: Ali names open source projects to learn from, such as ESLint. Most are far larger
  than this engine, and copying their structure would break rule 10 of `clean-code`.
- Decision: Try an idea on this engine first. Add it to the skill that already covers the
  subject. Write a new skill only for a subject that no skill covers and that the current
  release needs. `docs/open-source-lessons.md` records what was taken, postponed and left
  out. Add a `rule-engine` skill to the list of D-007, due at the start of V0.8.
- Reason: A skill for each project was rejected, because its rules would overlap with the
  existing ones and nobody would know which to follow.
- Consequence: Ideas for a later release wait in that file and must be read when the
  release starts.

## D-014: A fault of the tool ends with exit code 2

- Date: 2026-12-23
- Status: Accepted
- Context: A wrong folder and an unexpected exception both end with exit code 1. A script
  cannot tell whether the user or the tool has to change.
- Decision: Exit code 1 means that the user has to change something. Exit code 2 means that
  the tool failed. The `cli-behavior` skill has the full table.
- Reason: ESLint also separates the two in this way. A code for each kind of mistake was
  rejected, because nobody needs it yet.
- Consequence: Scripts may depend on these codes, so a change needs a new decision. D-012
  still decides between 0 and 1.

## D-015: Comments that belong to a route are copied or reported

- Date: 2026-12-23
- Status: Accepted
- Context: Comments are not part of the syntax tree, so a converted route loses them without
  a word in the report. They can hold rules that the code does not show.
- Decision: Copy the comments directly above a converted route to its action. Report a
  comment inside the route or behind it, and still convert the route. The table is in
  `typescript-ast`.
- Reason: Copying comments from inside a handler was rejected for now, because the generated
  code has another shape and the comment could end up at the wrong value. Not converting such
  a route was rejected, because its behavior is not in doubt.
- Consequence: A route can be converted and still have an entry in the report. Exit code 0
  stays right for it (D-012).

## D-016: Two more skills cover dependencies and the checks on GitHub

- Date: 2026-12-23
- Status: Accepted
- Context: Ali asked that the skills cover separation of concerns, dependency management,
  testability, extensibility, error handling, type safety, maintainability and CI/CD.
- Decision: Add `dependency-management` and `ci-cd`. The other topics have a home already,
  so their missing rules go there: error handling and extensibility to
  `engine-architecture`, type safety to `clean-code`, testability to `migration-testing`.
- Reason: A skill for each topic was rejected, because one rule would then stand in several
  places and the copies would drift apart.
- Consequence: Publishing stays with `release-check` (D-007).

## D-017: One skill covers design principles and patterns

- Date: 2026-12-23
- Status: Accepted
- Context: D-006 rejected general skills for SOLID and design patterns. Ali later asked for
  one, and wants it to cover nearly every pattern with an example.
- Decision: Add `design-principles`. Its main file goes from the problem to the pattern. The
  patterns are in reference files by group, which are read only when needed. Each entry says
  where the engine uses the pattern or may need it, and when not to use it.
- Reason: A skill for each principle was rejected, because they answer the same question. A
  plain catalog was rejected, because it pushes toward layers that nobody needs, which was
  the reason in D-006.
- Consequence: The code examples have to compile. Check them when TypeScript or .NET changes.
  Rule 10 of `clean-code` still decides when an abstraction is allowed.

## D-018: Only Express 4 and 5 are converted

- Date: 2026-12-23
- Status: Accepted
- Context: Section 21 allows an unknown framework version only where compatibility is
  established. Every pull request compares the generated projects with Express 5.
  The same tests passed once with Express 4.22.3 on 2026-12-23, and a project on
  Express 3 was converted without a word.
- Decision: When `package.json` names another version, such as `^3.0.0`, report that line
  and every route, and convert nothing. When it names none, or a range that is not plain, convert and
  list this under the known limitations.
- Reason: A package that reads every kind of range was rejected for now, because
  almost every project names a plain version. Stopping for an unknown version was rejected, because a missing or open version is
  common in example projects and says nothing against the routes.
- Consequence: A new major version of Express has to be compared before it is added.

## D-019: A release is a Git tag and a GitHub release, and V0.1 is version 0.1.0

- Date: 2026-12-23
- Status: Accepted
- Context: The specification asks for a Git tag and a changelog (section 39.3) and names
  releases V0.1 to V2.0. npm versions have three numbers.
- Decision: V0.1 is `0.1.0` in `package.json` and the tag `v0.1.0`. A fix after it is `0.1.1`.
  `CHANGELOG.md` has an entry for each version, and the GitHub release repeats it. Nothing is
  published to npm.
- Reason: Publishing to npm was rejected for now, because the tool converts too little for
  people who do not know the project.
- Consequence: Users clone the repository. Publishing to npm later needs a free package name
  and a licence.

## D-020: GitHub publishes a release when its pull request is merged

- Date: 2026-12-23
- Status: Accepted
- Context: Claude's sessions may not create GitHub releases, so Ali had to publish V0.1 by hand.
  Ali asked that later releases need no such step.
- Decision: A job in `ci.yml` runs on `main` after all checks have passed. When the version in
  `package.json` has no tag, it creates the tag and the release from `CHANGELOG.md`. Only this
  job may write to the repository. Merging a release pull request is the approval to publish.
- Reason: A personal access token was rejected, because it is a secret that lasts and can do more
  than this one step. The token of the job ends with the job.
- Consequence: Whoever merges a change of the version publishes it. The version changes only in a
  release pull request.

## D-021: V0.2 supports `app.use(express.json())`, and other middleware waits for V1.6

- Date: 2026-12-23
- Status: Accepted
- Context: An Express project reads a JSON request body with `app.use(express.json())`, usually
  before all routes. Today that line stops the conversion of every later route (D-011). The
  specification asks for request bodies in V0.2 and for middleware in V1.6.
- Decision: V0.2 supports this one call. Every other `app.use(...)` is still reported and still
  affects the later routes, until V1.6.
- Reason: Without it, V0.2 could convert almost no project with a POST route. Treating all
  known middleware as harmless was rejected, because some of it protects or changes routes.
- Consequence: This changes the consequence of D-011 for this call only. `express.json()` also
  answers by itself, such as with 400 for broken JSON, so V0.2 has to compare that too.

## D-022: The tool comes to npm as a trial after V0.6 and officially with V1.0

- Date: 2026-12-23
- Status: Accepted
- Context: Ali wants developers to be able to use the tool. D-019 keeps versions on GitHub, and
  the specification has no stage for publishing.
- Decision: Add a stage in two steps: a trial version on npm after V0.6, and the official one
  with V1.0. A licence is chosen before the first. The [plan](publishing-plan.md) has the
  details.
- Reason: Publishing earlier was rejected, because the tool would convert only simple examples
  and developers would judge it by them.
- Consequence: D-019 holds until V0.6 is released. The licence is still open.

## D-023: The generated project adds no check that the source does not have

- Date: 2026-12-23
- Status: Replaced by D-036
- Context: Without a check in the source, Express accepts `{ "name": 5 }` and stores it. ASP.NET Core
  answers 400 when the DTO says that `name` is text.
- Decision: The generated project accepts what the source accepts.
- Reason: Checking data is the job of the validation that the developer of the source wrote, often in
  a file of its own. Rejecting wrong types was proposed for clearer C# types and turned down by Ali.
- Consequence: A type in the source does not prove what a request contains, so values from a request
  need a form that can hold any JSON. Another method on a known path also answers as Express does,
  with 404.

## D-024: One general converter follows functions into every file

- Date: 2026-12-23
- Status: Accepted
- Context: The specification adds one kind of code at a time, such as validation, helper functions and
  middleware. Ali pointed out that a tool that needs separate support for each kind of file cannot
  convert real projects.
- Decision: V0.2 builds one converter for ordinary TypeScript statements. It starts at the route and
  follows each function into its file, whatever the file is for. Only ideas of Express and external
  libraries need rules of their own.
- Reason: In an experiment with a route, validation, middleware and a service in four files, one
  translator converted all of them. 16 of 19 requests got the same status and body as from Express.
  The other three came from treating `null` and a missing value as the same, and from an ID written
  as `0x2`.
- Consequence: V0.2 becomes larger and takes work from later releases (D-025). The C# in the experiment
  had no types and was hard to read, so types are used where the source proves them. A route is not
  converted when a function that it needs cannot be.

## D-025: The releases follow the order in `docs/roadmap.md`

- Date: 2026-12-23
- Status: Accepted
- Context: D-024 changes what V0.2 contains, and with it several later releases.
- Decision: Keep the release numbers and goals of the specification, and move the parts that
  [the roadmap](roadmap.md) lists. The specification stays unchanged (D-002).
- Reason: New release numbers were rejected, because the specification and the documents refer to
  the old ones.
- Consequence: Read the roadmap before a release file. Middleware other than `express.json()` no
  longer waits for V1.6, which changes that part of D-021. The small behavioral model starts in V0.2, so
  the `canonical-model` skill of D-007 is due before its second slice, not in V0.4. The trial version on npm stays after
  V0.6 (D-022).

## D-026: AI decides on the design where no rule covers a case, after asking the user

- Date: 2026-12-23
- Status: Accepted
- Context: The specification lets AI help with separate questions from V1.1 on. Ali wants it to be
  responsible for architecture and design decisions in the cases that the rules cannot cover.
- Decision: Rules come first. Where none covers a case, AI makes the design decision, and the tool asks
  the user before it writes the result. AI does not decide what the project does.
- Reason: Writing a decision that passed its checks without asking, and showing it in the report, was
  proposed because a large project may have many. Ali chose to be asked.
- Consequence: A run can stop for an answer. A decision is tried in a temporary copy first, and an
  approved one is saved, so that the same case is asked once. The role starts in V1.0. The
  [roadmap](roadmap.md#the-role-of-ai) has the details. Approval before use also
  follows sections 8.4 and 26.

## D-027: A route is a list of steps that know neither Express nor C#

- Date: 2026-12-24
- Status: Accepted
- Context: Until now a route was one status and one JSON value. Conditions and values of the request
  need more, and section 26 keeps the model independent of both frameworks.
- Decision: `src/models/behavior.ts` describes a route with two kinds of steps, `respond` and `decide`,
  and with values and conditions that have no side effect. Query values keep the meaning they have in
  Express: missing, one text or a list. The generated project reads them through a small file of its
  own, `Support/QueryValues.cs`.
- Reason: Turning Express code straight into C# text, as in the experiment of D-024, was rejected,
  because later releases compare and check the model. `Request.Query` of ASP.NET Core was rejected,
  because it ignores the case of names.
- Consequence: The `canonical-model` skill explains how to extend it. The version, the schema and
  the source line of each step wait for V0.4.

## D-028: Each source file with functions becomes one static class

- Date: 2026-12-24
- Status: Accepted, partly replaced by D-036
- Context: Routes call functions that stand in other files. The [roadmap](roadmap.md) says that in V0.2
  each source file becomes one C# file.
- Decision: The function of a route becomes its action in the controller. The functions that it calls
  become static methods of a class for their source file, such as `Functions/StudentRulesFunctions.cs`
  for `src/student.rules.ts`. A parameter is a `string` when every call gives it a text, and an
  `object?` otherwise. A result has the type that covers all its values.
- Reason: Writing the content of a function into every action that calls it needs no new kind of
  step, but it repeats code and loses the names and files that the developer chose. The end
  `Functions` keeps a class such as `User` or `Path` apart from names of .NET.
- Consequence: Only functions that compute a value are followed. Those that get `req` or `res` come with
  the middleware in the last slice of V0.2. V0.3 may turn these classes into services.

## D-029: The generated project reads JSON bodies itself, as Express does

- Date: 2026-12-24
- Status: Replaced by D-036
- Context: `app.use(express.json())` answers some requests itself, for every path: 400 for broken JSON
  or a top-level value that is no list or object, 413 above 100 KB, 415 for an unknown encoding.
  A request without JSON has no body in Express 5 and `{}` in Express 4. Values may have any type (D-023).
- Decision: A small middleware of the generated project, `Support/RequestBody.cs`, does the same before
  every route. Fields are read by name through `Support/JsonValues.cs`, which keeps a missing value apart from
  `null`. In the model such a value has the kind `json`. Only the call without options and path counts, and
  every converted route has to stand below it.
- Reason: Model binding of ASP.NET Core with a typed DTO was rejected, because it answers 400 or 415
  where Express accepts the request. `JsonElement` alone was rejected, because it keeps numbers and
  repeated names as they were sent, and does not know what counts as true in JavaScript.
- Consequence: A constant that reads a field becomes a variable at its place, because reading a field of
  a missing body ends with 500. Errors have the status of Express without its HTML page. The next
  slice decides what a DTO adds to this.

## D-030: A list in memory becomes a static list of model objects

- Date: 2026-12-24
- Status: Accepted, partly replaced by D-036
- Context: V0.2 asks for a known pattern of in-memory storage, with models. In Express projects this is an
  array of objects at the top level of a file.
- Decision: Such a list becomes a `static readonly List<Student>` in a class for its source file, such as
  `Data/StudentsData.cs`, and its items get a class such as `Models/Student.cs`. The class takes its name from
  the type in the source, or from the name of the list. The fields and their types come from the items
  themselves, not from the TypeScript type. All numbers are `double`, as in JavaScript. A list that code
  outside of the routes uses is reported. The work is split in two pull requests: reading lists, then
  changing them.
- Reason: The type in the source may promise what the data does not hold, and TypeScript does not check
  it when the project runs. `int` for an ID was rejected, because `Number("1.5")` and `Number("x")` have to work as in
  Express. A database or a repository class was rejected, because the source has none.
- Consequence: Parameters and results of functions (D-028) can now also be a `double`, a `Student` or a
  `List<Student>`. A field that is `null` in one item and missing in another is reported, because C# has one empty
  value. The slice that changes lists has to say which values a changed field may take, and
  how requests at the same time stay in order.

## D-031: Changing a list keeps the order and the types of the source

- Date: 2026-12-24
- Status: Accepted, partly replaced by D-036
- Context: Routes of a CRUD API add, change and remove items of a list in memory (D-030). Node.js runs one piece of
  code at a time, and ASP.NET Core runs requests side by side. JavaScript lets a field hold anything.
- Decision:
  - The type of a field covers the items at the start and everything that a converted or reported route writes into
    it. A value of the body makes it an `object`, unless a check such as `typeof name === "string"` came before.
  - `let nextId = 4` becomes `public static double NextId = 4` in the class for its file. New IDs are made as in the
    source.
  - A project whose routes change data answers one request at a time, through `Support/OneAtATime.cs`. The body is
    read before that, so a slow sender does not hold up the others.
  - What a constant reads from a list is worked out at its place, before a later step changes the list.
  - A new item needs its fields written one by one. `{ id, ...req.body }` is reported, because the body may bring any
    field, and a class has only those that it names.
  - `splice`, `students[index]` and `students[index] = student` call `Support/ListValues.cs`, because `RemoveAt` fails for
    a place that is not there, and `splice(-1, 1)` removes the last item.
- Reason: Locks around each list were rejected, because a route may read, decide and then change. A
  `ConcurrentDictionary` was rejected, because it keeps no order. Types from the TypeScript code were rejected in D-030.
- Consequence: Answers of such a project are written one after another, too, which costs speed under load. A database
  (V0.6) removes the need for it.

## D-032: Own middleware becomes a function that answers or gives null

- Date: 2026-12-24
- Status: Accepted
- Context: In Express, a function between the path and the handler, or in `app.use(...)`, answers a request
  or calls `next()`. Most projects check a login or a body in this way. D-021 left it to V1.6, and D-025 moved it to V0.2.
- Decision:
  - Such a function becomes a static method of the class for its source file (D-028), such as
    `public static IActionResult? CheckLogin(HttpRequest request)`. It returns the answer, or `null` for `next()`. A value of the
    path is a parameter of its own.
  - An action asks the functions of its route first: `if (AuthFunctions.CheckLogin(Request) is { } answer)`, and
    returns that answer.
  - `app.use(...)` above all routes becomes `app.UseFunction(AuthFunctions.CheckLogin, "/admin")` in `Program.cs`, in the
    order of the source and around `UseJsonBody`.
  - `app.use(...)` below a route becomes a part of each later route that it covers. It also runs in the fallback,
    for requests that no route answers. When it covers only some requests of a later route, it is reported.
  - `UseOneAtATime` (D-031) moves in front of the first function that uses a list or counter.
- Reason: Filters and attributes of ASP.NET Core were rejected, because the order in the source would be
  spread over several places, and a filter does not run for an unknown path. A middleware class for each function was rejected,
  because the same function often stands on a route too. A single pipeline for everything was rejected,
  because routes above an `app.use(...)` must not run it.
- Consequence: A middleware between routes shows up in several actions. What a middleware passes on, such as
  `req.user`, has no place in this form and is reported.

## D-033: A function that gets `res` returns the answer

- Date: 2026-12-24
- Status: Accepted
- Context: Many projects send answers through functions of their own, such as `sendError(res, 404, "Not found")`, and
  read the request in others, such as `getId(req)`. ASP.NET Core sends what an action returns, so there is no `res` to pass on.
- Decision:
  - A function that gets `res` becomes a static method of the class for its source file (D-028) that returns an
    `IActionResult`. `return sendNotFound(res);` becomes `return ResponsesFunctions.SendNotFound();`.
  - `res` disappears from the parameters. `req` becomes `HttpRequest request`, always first, followed by the values
    of the path that the function or one that it calls reads. All others stay in their order.
  - The type is `IActionResult?` only for a function that can call `next()`. This also holds for middleware (D-032).
  - The function has to answer in every case. One that sometimes answers and tells its caller so is reported.
  - A status may come from a parameter when all calls give it numbers that stand in the code, so that the tool can
    check them.
- Reason: Copying the steps into every action was rejected, because one function of the source would then become many copies.
  Writing to `HttpContext.Response` was rejected, because an action that also returns a result would send two answers.
- Consequence: A function that gets the same arguments as middleware has one method for both uses.

## D-034: The report ends with an inventory of the whole project

- Date: 2026-12-24
- Status: Accepted
- Context: The tool read the project from its routes, so a call such as `startJob()` in `app.ts` or a file that nothing
  imports was neither converted nor reported. That breaks the rule to skip nothing in silence. Ali agreed to an inventory
  before the V0.2 release.
- Decision:
  - The analysis lists every part of the source and whether the app uses it, starting at the files that run with the
    app. The command then compares this list with what was really written.
  - Each part has one result: converted, not converted or not used. The report lists all but the routes and
    calls of `app.use`, which have lists of their own, and ends with the numbers of all.
  - Parts that are not converted are no diagnostics and do not change the exit code (D-012).
- Reason: Diagnostics for each part were rejected, because a function that only an unconverted route uses is no problem of its
  own. Reading only the text of the files was rejected, because names follow imports.
- Consequence: Everything new that the generation writes has to be recognised in `take-inventory.ts`. Which release
  converts what the inventory finds is still open.

## D-035: DTOs move from V0.2 to V0.3

- Date: 2026-12-24
- Status: Accepted
- Context: The specification asks for DTOs in V0.2. The generated project reads bodies itself, because a typed DTO refuses
  requests that Express accepts (D-029), so V0.2 converts CRUD routes without one.
- Decision: V0.2 is published without DTOs. V0.3 adds them, together with the folders for controllers, services and models.
- Reason: Adding them before the release was rejected, because the converted routes answer like Express without
  them, and V0.3 decides the layout of the output anyway.
- Consequence: V0.3 has to say what a DTO looks like that does not refuse what Express accepts (D-023).

## D-036: The target framework's own rules decide how the output is written

- Date: 2026-12-24
- Status: Accepted
- Context: The generated project copies Express down to small details (D-023, D-029). `student-crud` needs nine helper
  files in `Support/` for that, and its actions read the body by hand. No .NET developer would write it so.
- Decision: The source becomes a syntax tree, the tree becomes a description of what the code does, and the rules of
  the target framework decide how that is written. The description holds no habits of JavaScript or Express. Another
  target later brings rules of its own and reads the same description. For ASP.NET Core:

  | Subject | Form | Replaces |
  | --- | --- | --- |
  | Request body | A DTO class as the parameter of the action, with fields that may be missing, and `NumberHandling = Strict` | D-023, D-029 |
  | Number in a path | `int.TryParse` | `Number(text)` as in JavaScript, in D-030 |
  | Data in memory | A singleton service. One lock covers a whole change, from the search to the write | The static list of D-030, one request at a time of D-031 |
  | Functions | Services that `Program.cs` registers | The static classes of D-028 |
  | Numbers | `int` for a number that the tool counts up, such as an ID. `double` for all others | Every number a `double`, in D-030 |

  What stays as in the source: the routes, the shape of the answers and the checks that the developer wrote. The report
  names each possible difference with its file and line. These differences are accepted:

  | Request | Express | ASP.NET Core |
  | --- | --- | --- |
  | A wrong type that the developer checks, such as `"age": "22"` | 400 with the developer's message | 400 with the message of ASP.NET Core |
  | A wrong type that nobody checks, such as `"email": 7` | Accepted | 400 |
  | `"email": null` | `null` in the answer | The field is left out |
  | `NAME` instead of `name` in the body | Another field | The same field |
  | No JSON, where the code reads `req.body.name` | 500 | 415 |
  | `/students/0x3` | Student 3 | 400 |
  | `DELETE /students/abc` | 404 | 400 |
  | `?name=Sara&name=Omar` | A list | The first value |
  | `?name=` | An empty text | As if it was not sent |
  | A method that a known path does not have | 404 | 405 |

- Reason: Ali chose code that a .NET developer would write over the same answer in every rare case. In a trial by hand,
  19 of the 22 recorded requests of `student-crud` got the answer of Express, without `Support/`. `NumberHandling = Strict`
  is needed because ASP.NET Core otherwise reads `"22"` as a number, which passes the developer's check. Fields may be missing
  so that a missing one still gets the developer's message. A list without a lock lost items in the trial when many requests
  came at once. `int` for every number was rejected, because it refuses `"age": 20.5`.
- Consequence: The slices of V0.3 in the [roadmap](roadmap.md#slices-of-v03) change the output one part at a time. Until its
  slice is merged, a part keeps the form of the older decision. Own middleware (D-032, D-033) was not part of the trial, and
  its slice decides whether it keeps a small helper file. A difference that is not in the table needs Ali's agreement.

## D-037: The comparison with Express has a list of accepted differences

- Date: 2026-12-24
- Status: Accepted
- Context: The tests demand the answer of Express for every request. D-036 allows some others, and earlier tests may not be
  loosened.
- Decision: `tests/e2e/accepted-differences.ts` names each request that may be answered differently, with both exact
  answers and the reason. Every other difference fails the test. An entry also fails when either server answers otherwise than
  recorded, or when no request uses it. `expected/requests.json` of a fixture keeps the answers of Express.
- Reason: Removing the requests was rejected, because nobody would notice a third answer. Comparing only the status was
  rejected, because it hides a wrong message.
- Consequence: A slice adds its entries together with the code that causes them. The three recorded requests of `student-crud`
  with `0x3`, a repeated `name` and `"age": "22"` still get the answer of Express, so they join the list in the slices that change them.

## D-038: Common code that had no release gets one

- Date: 2026-12-24
- Status: Accepted
- Context: The review before V0.3 found code that many projects use and that no release named. D-034 left open when a
  job that starts with the app is converted.
- Decision:

  | Code | Release | Why there |
  | --- | --- | --- |
  | `console.log`, as `ILogger` | V0.3 | It is in most projects and stops the conversion of its route |
  | `<`, `>`, and defaults through `??` and `\|\|` | V0.4 | With calculations |
  | `map` and `sort` | V0.4 | With the operations on lists |
  | `{ ...req.body }` and `Object.assign` | V0.4 | They need the fields of the DTO from V0.3 |
  | Reading headers | V0.4 | Checks of a login need them |
  | `startJob()`, as a `BackgroundService` | V0.7 | It usually needs the database of V0.6 |

- Reason: Ali agreed to these releases. Converting all of them in V0.3 was rejected, because that release already changes the
  whole output.
- Consequence: Until then the report names them as before.

## D-039: A body becomes a DTO when the code shows the type of every field

- Date: 2026-12-24
- Status: Proposed
- Context: D-036 asks for DTO classes. A class needs a type for each field, and JavaScript code often names none. Real
  servers also showed differences that the table of D-036 does not name.
- Decision:
  - The type of a field comes from what the code does with it: `typeof`, a comparison with a text, number, `true` or `false`, or
    a list field of one type that it goes into. This is followed through constants and functions.
  - When one field has no type or two, or the code uses the whole body, a field of a field, `null` or `req.body?.name`, the body is read as before
    (D-029). So it is for a function in `app.use(...)`, which runs before ASP.NET Core reads the body.
  - Routes that give their bodies to the same function share one class.
  - These differences are accepted, too, for a body with a class:

  | Request | Express | ASP.NET Core |
  | --- | --- | --- |
  | `null` for a field that the code tells from a missing one, such as `price !== undefined` | The branch for a field that was sent | The branch for a missing field |
  | No JSON, with Express 4 or in code that needs no field | What the code does without any field | 415 |
  | An empty body, `[]`, or any other JSON that is no object | What the code does without any field, or 500 | 400 with the message of ASP.NET Core |
  | A content type such as `application/vnd.api+json` | As if no JSON was sent | Read as JSON |
  | A body that does not fit, on a route that would answer 403 or 404 first | 403 or 404 | 400 |
  | A wrong type for which the code has a branch of its own | That branch | 400 |
  | Half of a surrogate pair, such as `"\ud800"` | Accepted | 400 |

  - And these, for a project whose bodies all have classes, because nothing reads a body before the route:

  | Request | Express | ASP.NET Core |
  | --- | --- | --- |
  | Broken JSON, on a route that reads no body or an unknown path | 400 | The usual answer of the route, or 404 |
  | A body above 100 KB | 413 | Accepted, up to the 30 MB of ASP.NET Core |
  | Broken JSON or an unknown charset, on a route with a class | 400 or 415 with a page | The same status with the message of ASP.NET Core |
  | A broken gzip body, or an unknown `Content-Encoding` | 400, or 415 | 500, or read as it is |

- Reason: Making every unknown field an `object?` was rejected, because such a class needs the helpers in `Support/` again. The types
  that the source writes were left out for now, because D-030 does not trust them. A limit of 100 KB of our own was rejected, because no
  .NET developer would expect one.
- Consequence: `Program.cs` calls `UseRequestDecompression()`, because Express reads packed bodies. `Support/OneAtATime.cs` waits for the
  body before it takes its turn (D-031). A project can hold both forms. `Support/RequestBody.cs` then reads every body first, as Express does, and hands it on.
