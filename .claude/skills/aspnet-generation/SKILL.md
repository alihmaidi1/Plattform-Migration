---
name: aspnet-generation
description: Shape of the ASP.NET Core project that the engine generates, with controllers, names, folders, JSON and the rules of ASP.NET Core that decide how it is written. Use when writing or changing code under src/generation/ or templates/aspnet/, choosing C# names, turning a JSON value into C#, or fixing a difference between the generated project and its source.
---

# The generated ASP.NET Core project

The output is written from the description in the model, by the rules of ASP.NET Core, and not by copying how
Express or JavaScript works (D-036). It should look like code that a .NET developer would write by hand.

- **Stays as in the source:** the routes, the shape of the answers and the checks that the developer wrote.
- **May differ:** only what the table in D-036 names. The report says where, and `accepted-differences.ts` holds both
  answers (`migration-testing`).
- **Everything else** that differs is a bug. If ASP.NET Core has no usual way to give the same answer and D-036 does not
  name the case, stop and ask Ali.

## The way to V0.3

The slices in the [roadmap](../../../docs/roadmap.md#slices-of-v03) change the output one part at a time. The rest of this
skill describes the code as it is now. The slice that changes a part rewrites its section here in the same pull request.

| Part | Now | From V0.3 on | Slice |
| --- | --- | --- | --- |
| Path and query | `ToNumber()`, `ReadQuery` | `int.TryParse`, `[FromQuery]` | 3 |
| Method that a path does not have | 404 through `MapFallback` | 405 | 3 |
| Data in memory | A static list in `Data/`, one request at a time | A singleton service with a lock | 4 |
| Functions | A static class in `Functions/` | A registered service in `Services/` | 4 |
| Routers | Reported | A controller for each | 5 |
| `console.log` | Reported | `ILogger` | 6 |

Rules that the trial by hand showed:

- Set `NumberHandling = Strict`. ASP.NET Core otherwise reads `"22"` as a number, which passes the developer's check.
- Make the fields of a DTO nullable. A missing field otherwise gets the message of ASP.NET Core, not the developer's.
- Hold the lock from the search to the change. A lock around each single call still loses items.
- Use `int` only for a number that the tool counts up, such as an ID. `int` for the others refuses `"age": 20.5`.
- The usual JSON names of ASP.NET Core turn `Message` into `message`. The shape of an answer stays, so such keys need care.

Do not add a new file to `Support/`. The aim is an output without that folder.

This skill covers the C# side only. `engine-architecture` says where the engine's own
code goes, and `migration-testing` says how to build and compare the result.

## Files

```
output/
  HelloApi.csproj
  Program.cs
  Controllers/
    HelloController.cs
    MaintenanceController.cs
  Functions/               a class for each source file whose functions the routes call
    StudentRulesFunctions.cs
  Data/                    a class for each source file whose lists the routes use
    StudentsData.cs
  Models/                  a class for the items of each list
    Student.cs
  DTOs/                    a class for each body whose fields have known types
    CreateStudentDto.cs
  Support/                 only what the routes need
    KeepBlankText.cs       with parameters in a path
    QueryValues.cs         with values of the query
    OptionalValues.cs      with values that can be missing, in an object or a text
    ListValues.cs          with splice and places in a list
    OneAtATime.cs          with requests that change a list
    Middleware.cs          with app.use(check) and a function of the project
    Answers.cs             with functions that answer a request themselves
    NumberValues.cs        with Number(text) and parseInt(text, 10)
    JsonNumbers.cs         with numbers that are known only when the project runs
    RequestBody.cs         with a body that has no class, and the one below
    JsonValues.cs
```

Use controllers, not Minimal APIs (V0.1 and V0.3). Do not add services, a
solution file, Swagger, HTTPS redirection or authentication: the source has none of
them, and redirection would change the answers. Services come with their slice of
V0.3.

### The project file and `Program.cs`

Both are in `templates/aspnet/`. The project file is copied without a change. `Program.cs` removes two
output formatters and sets `PropertyNamingPolicy` to `null`.

Each of the three settings removes a real difference. Without them `Message` becomes
`message`, `Ok(null)` answers 204 without a body, and `Ok("hi")` answers `text/plain`.

Its `MapFallback` makes a method that a known path does not have answer 404, as in Express, and
not 405, until slice 3 of V0.3. Its pattern is `{*path}`, because the default one skips paths such as
`/file.json`.

### `Controllers/HelloController.cs`

```csharp
using Microsoft.AspNetCore.Mvc;

namespace HelloApi.Controllers;

[ApiController]
public class HelloController : ControllerBase
{
    // Source: src/app.ts:6
    [HttpGet("/hello")]
    public IActionResult Get()
    {
        return Ok(new
        {
            Message = "Hello, world!",
            version = 1,
            tags = new object?[] { "demo", "static" },
            next = (object?)null,
        });
    }
}
```

- Write the full path on each action, copied from the source. Do not put
  `[Route("[controller]")]` on the class: a rename would then change the URL.
- `// Source:` gives the file and line of the route, so that each action can be traced
  back (11.4).
- Status 200 is `Ok(value)`. Any other status is `StatusCode(503, value)`. Do not use
  `NotFound(value)` and similar helpers, so that there is only one form to test.
- Indent with four spaces, end lines with `\n`, and end the file with one line break.

## Names

A name part is the text split at every character that is not an ASCII letter or digit,
with the first letter of each piece in upper case: `order-items` gives `OrderItems`.

| Name | Rule | Example |
| --- | --- | --- |
| Project and namespace | The name of the source folder | `hello-api` gives `HelloApi` |
| Controller | The first path segment. Skip a leading `api` and `v1` while another segment follows | `/api/v1/students` gives `StudentsController` |
| Action | The HTTP method and the segments after that one, with `By` before a parameter | POST `/students/top` gives `PostTop`, GET `/students/{id}` gives `GetById` |
| Class for functions | The source file, or its folder for `index.ts`, with `Functions` | `student.rules.ts` gives `StudentRulesFunctions` |
| Class for lists | The source file, or its folder for `index.ts`, with `Data` | `data/students.ts` gives `StudentsData` |
| Class for a body | POST to several things gives `Create`, PUT `Update`, PATCH `Patch`, then the last word of the path in the singular, and `Dto` | POST `/students` gives `CreateStudentDto`, POST `/auth/login` gives `LoginDto` |
| Class of an item | The type in the source, or the name of the list without its plural | `students` gives `Student` |
| Property of an item | Large first letter, with the name in the JSON above it | `name` gives `Name` |
| Function | Large first letter | `isKnown` gives `IsKnown` |
| Path or query value, parameter or stored result | Small first letter | `student-id` gives `studentId` |

- The path `/` gives `HomeController`.
- If nothing is left of a name or it starts with a digit, put `App` in front of a
  project name and `Route` in front of a controller name: `/2fa` gives
  `Route2faController`.
- Put `App` in front of a project name that the templates use, such as `Program` or
  `WebApplication`, and of `System`. The project does not build or start otherwise. A new
  type in a template may need an entry in `name-project.ts`.
- Routes with the same controller name share one controller. Compare without case,
  because Windows cannot hold both `FooBarController.cs` and `FoobarController.cs`. The
  first spelling wins.
- If an action name is taken, add the next free number: `Get`, `Get2`. Treat `GetType`
  and `GetHashCode` as taken, because every C# object has them, and the name of the
  controller itself: `/get/controller` gives `GetController2`.
- Keep the actions in the order of the routes, and sort the files by path.

- ASP.NET Core gives `action`, `area`, `controller`, `handler` and `page` in a path a meaning of its
  own, so `{action}` becomes `{action2}`. Route values ignore case, so `ID` and `id` are the same name.

## Values of the request

| Model | C# |
| --- | --- |
| Path value | A `string` parameter of the action |
| Query value | `var q = Request.ReadQuery("q");` at the top of the action. An `object?` that is `null`, a `string` or a `string[]` |
| Query value as a field of an object | `.AddIfPresent("q", q)` behind a dictionary, because JavaScript leaves a missing field out |
| Text with values | `$"Hello, {name}!"`, and `{q.ToText()}` for a query value |
| Body with known fields (`record`) | `CreateStudentDto body` as a parameter, and `body.Name` |
| Any other body | `var body = Request.ReadBody();` at the top of the action. An `object?` as `JsonValues.cs` describes it |
| Field of the body | `body.GetField("name")`, and `body.FindField("name")` for `req.body?.name` |
| Value of the body in a text | `{name.ToJsonText()}` |

- These helpers copy Express. Slice 3 of V0.3 replaces `ReadQuery` with `[FromQuery]`. Do not build anything new on them.
- `KeepBlankText` belongs to every project with path values. Without it `/students/%20` answers 400.

### Classes for bodies

```csharp
    [JsonPropertyName("age")]
    public double? Age { get; set; }
```

- Every property has a `?`, so that a missing field reaches the check of the developer. After that check, write
  `age.Value` for a number or `bool`, and nothing for a text.
- `typeof age !== "number"` becomes `age is null`: ASP.NET Core has refused every other type before (D-036).
- ASP.NET Core reads the body of a project whose bodies all have classes. `RequestBody.cs` is then left out. In a mixed
  project it reads every body first and puts it back for ASP.NET Core.
- `UseRequestDecompression()` unpacks gzip bodies as `express.json()` does. `OneAtATime` waits for the body before it takes its turn.
- `src/generation/bodies/` writes the classes, and the analysis decides which bodies get one (`canonical-model`).

## Functions

```csharp
    // Source: src/student.rules.ts:8
    public static bool IsKnown(string id)
    {
        return id is "1" || id is "2";
    }
```

- The type comes from `writeType`: `string`, `bool` or `object`, with `?` when the value can be missing or
  `null`. Never take it from a type in the source, which proves nothing about a request.
- A stored result is `var error = StudentRulesFunctions.ValidateId(id);`, next to the query values.
- Always keep the end `Functions` on the class. A class `User` would be hidden by a member of the
  controller, and `Path` would clash with .NET.
- `// Source:` of an action also names the place of its function when that is somewhere else.

### Functions that answer a request

```csharp
    // Source: src/checks.ts:4
    public static IActionResult? CheckId(HttpRequest request, string id)
    {
        if (id is "0")
        {
            return Answers.Json(400, "No such ID");
        }

        return null;
    }
```

- Own middleware has this form (D-032): `null` stands for `next()`. The request always comes first, then the
  values of the path that the function reads.
- A function that gets `res` from another one has it too (D-033), and its caller returns what it gives:
  `return ResponsesFunctions.SendError(404, "Not found");`. `writeCall` puts the request and the values of the path in front.
- The type has a `?` only when the function can call `next()` (`mayPass`).
- An action asks each middleware before it reads anything: `if (ChecksFunctions.CheckId(Request, id) is { } answer)`.
- `write-pipeline.ts` writes `app.use(...)` into `Program.cs`. The order there decides who answers, so change it only
  together with `tests/e2e/middleware-values.ts`.
- What stands below a route also runs in the fallback, because Express asks it about requests without a route.

## Lists

| Model | C# |
| --- | --- |
| `stored` | `StudentsData.Students` |
| `search` | `.Find`, `.FindAll`, `.FindIndex` and `.Exists` with `student => student.Id == id` |
| `property` | `student.Id`, `student!.Name` when the item may be missing and reading fails, `student?.Name` for `?.` |
| `count` | `.Count`. A variable for it is a `double`, because an `int` inside an `object` equals no `double` |
| `conversion` | `id.ToNumber()` and `id.ToInteger()` |
| `add`, `set` | `.Add(new Student { ... })`, `student.Name = name` |
| `take`, `at`, `put` | `.Splice(index)`, `.At(index)`, `.SetAt(index, student)` of `Support/ListValues.cs` |
| `replace` | `StudentsData.Students = ...`. The list is then not `readonly` |
| `counter`, `next` | `StudentsData.NextId`, `StudentsData.NextId++` |
| A number in a text | `{JsonNumbers.WriteNumber(number)}` |

- Name a model class with `using Student = Shop.Models.Student;`. With `using Shop.Models;`, a class such as `Task` is
  ambiguous.
- Every number is a `double`. A number in a property of the type `object` gets its `d`: `Code = 5d`. `writeFieldValue` decides this for every
  value that goes into a property.
- After a check of its type, a value of the body needs a cast: `Name = (string)name`.
- `Equals` says that NaN equals itself. Where both sides may hold it, write `x is not double.NaN && Equals(x, y)`.

## Conditions

| Model | C# | Opposite |
| --- | --- | --- |
| `equals` a text | `id is "1"` | `id is not "1"` |
| `equals` another value | `Equals(id, q)` | `!Equals(id, q)` |
| `missing`, `null` | `q is null` | `q is not null` |
| `true` | `RulesFunctions.IsKnown(id)` | `!RulesFunctions.IsKnown(id)` |
| `filled` | `q is not (null or "")` | `q is null or ""` |
| `typed` for a body field with a class | `age is not null` | `age is null` |
| `typed` as `text` | `q is string` | `q is not string` |
| `filled` for a value of the body | `name.IsFilled()` | `!name.IsFilled()` |
| `null` for a value of the body | `name.IsJsonNull()` | `!name.IsJsonNull()` |
| `equals` with a number | `age is 18d` | `age is not 18d` |
| `equals` for two values of one type, or a number alone | `student.Id == id` | `student.Id != id` |
| `no-number` | `double.IsNaN(id)` | `!double.IsNaN(id)` |
| `filled` for an item | `student is not null` | `student is null` |

These patterns work for a `string` and for an `object?`, and compare text exactly. Write `not` by
writing the opposite, never as `!(...)`. A condition that is always true would not build, because the
compiler warns about code that cannot be reached, so the analysis does not accept one.

## JSON values in C#

| JSON | C# |
| --- | --- |
| Object | `new { name = "Sara" }` |
| Object with a key that is not a plain name, or with keys that differ only in case | `new Dictionary<string, object?> { ["retry-after"] = 30 }` |
| Array | `new object?[] { 1, "a" }` |
| `null` | `null`, or `(object?)null` as a property of `new { }` |
| Whole number that fits `int` | `30` |
| Larger whole number, up to `Number.MAX_SAFE_INTEGER` | `2147483648L` |
| Any other number | `String(value)` with `d` after it: `0.1d`, `1e+21d` |
| `true`, `false` | The same |

- A plain name matches `/^[A-Za-z_][A-Za-z0-9_]*$/`. Write `@` before a C# keyword:
  `@class` still sends `class`.
- `new { a = 1, A = 2 }` compiles, but answers 500. That is why such an object needs a
  dictionary.
- In strings, escape `"`, `\`, control characters, and U+0085, U+2028 and U+2029, which
  end a line in C#. Write them as `\u` and four digits, never as `\x`, which reads a
  varying number of digits. Leave other text, such as Arabic, readable.

## Long lines

An array of plain values stays on one line while that line fits in 100 characters,
including its indent, what stands in front of it and two characters for `);`. Otherwise each item gets its own line, as
in an array of objects. Never break inside a string: a long text stays long.

The layout never changes a value. Decide it only where the C# text is written, in
`src/generation/csharp/`, and not in the route model.

## Comments of the source

A comment often holds what the code cannot say, such as "used by the mobile app". Copy the
comments that belong to a route to its action (D-015):

```csharp
    // Source: src/app.ts:7
    // Do not change: used by the mobile app.
    [HttpGet("/plans")]
```

- Write each line with `//`, also when the source uses `/* */` or `/** */`. Text such as
  `*/` or `///` then has no meaning in C#.
- Keep the words as they are. Do not translate or shorten them.
- `writeComment` keeps characters that end a line in C# inside the comment.

`typescript-ast` says which comments belong to a route and what happens to the others.

## Report what ASP.NET Core cannot repeat

Express serves these routes, but the generated project would answer differently or not
start at all. Report the route with its file and line, and do not generate it:

| Case | What ASP.NET Core does |
| --- | --- |
| A route that matches some requests of an earlier one and is more specific, such as `/m/{id}` after `/{a}/top` | Chooses the later route |
| A path that starts with `/~`, such as `/~user` | The whole application stops at startup |
| A string or key with half of a surrogate pair, such as `"\ud800"` | Sends `\ufffd` instead |
| Objects and arrays nested more than 31 levels deep | Can answer 500 |

These are limits of the target, so `src/generation/` finds them, not `src/analysis/`.

Differences that affect every route, such as `HEAD`, are listed in `migration-testing`.
Do not add code for them to the output without a decision.

## Templates

- `templates/aspnet/` holds text with placeholders. Decisions, such as names and
  escaping, stay in TypeScript, where they can be tested.
- `Program.cs` changes with what the routes need: values in a path, bodies with and without a class, requests that change a list,
  and `app.use(...)`. `src/generation/setup/` decides this. The project file is the same for every project.
- Replace with a function. In a replacement string, `$&` and `$'` have a special
  meaning, so a JSON text that contains them would be damaged.

```ts
// Wrong
template.replace("{{actions}}", actions);

// Right
template.replace("{{actions}}", () => actions);
```

- Fill each template once. A second pass would also replace a `{{name}}` that came from
  the user's JSON.

## Before you finish

1. The project builds with `dotnet build -warnaserror`, and `dotnet format
   --verify-no-changes` has nothing to change.
2. Its answers match the source or an accepted difference, as described in `migration-testing`.
3. Each row above that the change touches has a generation test.
4. Read one generated controller. Would a .NET developer accept it in a review?
