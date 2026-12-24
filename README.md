# Universal Software Migration Platform

The goal is a command line tool that reads an Express.js + TypeScript project and
generates an ASP.NET Core + C# project that does the same, written as a .NET developer would write it.

**Today it converts GET, POST, PUT, PATCH and DELETE routes that send JSON.** The routes can use values
of the path, the query and a JSON body, search and change lists in memory, decide with `if`, and call functions in any
file of the project.
It reports everything else with its file and line, and leaves it out of the new project. An inventory at the end gives
every function, value and line that runs at the start a result: converted, not converted, or not used.

## Try it

You need [Node.js](https://nodejs.org) 22.13 or later and the
[.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0). The commands are the same
in PowerShell on Windows and in a terminal on macOS and Linux.

```
git clone https://github.com/alihmaidi1/Plattform-Migration.git
cd Plattform-Migration
npm ci
npm run build
node dist/cli/index.js convert fixtures/hello-api ../hello-output
dotnet run --project ../hello-output --urls http://localhost:5000
```

Then open <http://localhost:5000/hello>. The C# code is in `../hello-output/Controllers`.
To convert your own project, use its folder instead of `fixtures/hello-api`.

- The source folder is only read.
- A route is left out when earlier code that is not converted may protect or change it, such as
  a login check.
- If a file with the same name is already in the output folder, nothing is written.
- If no route can be converted, nothing is written and the exit code is 1.
- If writing fails, for example on a full disk, the files written so far are removed.
- Exit code 2 means that the tool itself failed, not your project.

## Example

From a route like this one:

```ts
app.get("/students/:id", (req, res) => {
  if (req.params.id === "1") return res.json({ name: "Sara" });
  res.status(404).json({ error: "Not found" });
});
```

the tool writes:

```csharp
// Source: src/app.ts:4
[HttpGet("/students/{id}")]
public IActionResult GetById(string id)
{
    if (id is "1")
    {
        return Ok(new
        {
            name = "Sara",
        });
    }

    return StatusCode(404, new
    {
        error = "Not found",
    });
}
```

The function of a route can stand in another file, and so can the functions that it calls, such as this one in
`src/student.rules.ts`:

```ts
export function validateId(id: string) {
  if (id === "0") return "ID 0 is not used";
  return null;
}
```

Each such file becomes a class, here `Functions/StudentRulesFunctions.cs`:

```csharp
// Source: src/student.rules.ts:1
public static string? ValidateId(string id)
{
    if (id is "0")
    {
        return "ID 0 is not used";
    }

    return null;
}
```

A project with `app.use(express.json())` can read JSON bodies. This route:

```ts
app.post("/students", (req, res) => {
  const { name } = req.body;
  if (typeof name !== "string") return res.status(400).json({ error: "name is required" });
  res.status(201).json({ name });
});
```

becomes:

```csharp
// Source: src/app.ts:5
[HttpPost("/students")]
public IActionResult Post(CreateStudentDto body)
{
    var name = body.Name;

    if (name is null)
    {
        return StatusCode(400, new
        {
            error = "name is required",
        });
    }

    return StatusCode(201, new
    {
        name = name,
    });
}
```

The class for the body is `DTOs/CreateStudentDto.cs`:

```csharp
// Source: src/app.ts:5
public class CreateStudentDto
{
    [JsonPropertyName("name")]
    public string? Name { get; set; }
}
```

The tool takes the types of the fields from what the code does with them, such as the check above. When it cannot
tell the type of a field, as with `if (!name)` alone, the action reads the body by hand with `Request.ReadBody()`.

A list of records in memory, such as this one in `src/data/students.ts`:

```ts
export const students: Student[] = [{ id: 1, name: "Sara" }];
```

becomes the class `Models/Student.cs` and the list `StudentsData.Students` in `Data/StudentsData.cs`. A
search such as `students.find((student) => student.id === id)` becomes:

```csharp
StudentsData.Students.Find(student => student.Id == id)
```

Routes can also change such a list. This one:

```ts
let nextId = students.length + 1;

app.post("/students", (req, res) => {
  const { name } = req.body;
  if (typeof name !== "string") return res.status(400).json({ error: "name is required" });
  const student = { id: nextId++, name };
  students.push(student);
  res.status(201).json(student);
});
```

ends like this in C#:

```csharp
    var student = new Student
    {
        Id = AppData.NextId++,
        Name = name,
    };

    StudentsData.Students.Add(student);

    return StatusCode(201, student);
```

`splice(index, 1)`, `student.name = name`, `students[index] = student` and `students = students.filter(...)` work too.
The new project then answers one request at a time, as Node.js does. `fixtures/student-crud` shows a whole
CRUD API, with one route that is still reported.

Own middleware is converted as well. This function in `src/auth.ts`:

```ts
export function checkKey(req: Request, res: Response, next: NextFunction) {
  if (!req.query.key) return res.status(401).json({ error: "A key is required" });
  next();
}
```

becomes a method that gives the answer, or `null` to let the request go on:

```csharp
// Source: src/auth.ts:3
public static IActionResult? CheckKey(HttpRequest request)
{
    var key = request.ReadQuery("key");

    if (key is null or "")
    {
        return Answers.Json(401, new
        {
            error = "A key is required",
        });
    }

    return null;
}
```

For `app.get("/students", checkKey, listStudents)`, the action asks it first. For `app.use(checkKey)`
above the routes, `Program.cs` asks it about every request with `app.UseFunction(AuthFunctions.CheckKey);`.

A function that sends the answer for others, such as this one in `src/responses.ts`:

```ts
export function sendError(res: Response, status: number, message: string) {
  res.status(status).json({ message });
}
```

becomes a method that returns the answer, and `return sendError(res, 404, "Not found");` becomes
`return ResponsesFunctions.SendError(404, "Not found");`:

```csharp
// Source: src/responses.ts:3
public static IActionResult SendError(double status, string message)
{
    return Answers.Json((int)status, new
    {
        message = message,
    });
}
```

Where a body has a class, ASP.NET Core itself refuses one that does not fit, such as a number as the name. The report lists
these routes and the types. All other requests are read as Express reads them, with the help of files in `Support/`. V0.3
replaces them step by step with the usual ways of ASP.NET Core, and
[accepts a few differences](docs/supported-patterns.md#differences-in-the-generated-project) for it (D-036).

Comments directly above a route or function are copied too. The report lists the comments inside them,
which are not copied.

Projects on Express 4 and 5 are supported.

It reports what it cannot convert, such as `Object.assign(student, req.body)` or a
calculation, with the file and line. When the cause is in another file, it names that place as well. It also reports a file that loads the app with
`require("./app")`, because routes added there are not read. A route that unsupported
code before it may affect, such as `app.use(cors())`, is reported and not converted.
[Supported patterns](docs/supported-patterns.md) has the full list and the known
limitations.

The report ends with an inventory, so that nothing is left out in silence. For a project that also
starts a job and has an old file, it says:

```
Used by the app but not converted, 2 parts:
  startJob();  (src/app.ts:5)
  function startJob  (src/job.ts:1)

Not used by the app, so not converted, 1 part:
  src/email.ts

The project has 9 parts: 6 converted, 2 not converted, 1 not used.
```

## Progress

The latest release is V0.2. The [changelog](CHANGELOG.md) says what it can do and how it was
tested.

| Release | Adds | State |
| --- | --- | --- |
| [V0.1](docs/spec/releases/v0.1.md) | GET routes that send fixed JSON | Released |
| [V0.2](docs/spec/releases/v0.2.md) | Basic CRUD, with functions followed into other files | Released |
| [V0.3](docs/roadmap.md#slices-of-v03) | Output in the style of ASP.NET Core, `express.Router()` files and `console.log` | In progress. Request bodies become DTO classes. Slices 3 to 6 follow |

The [roadmap](docs/roadmap.md) lists every release to the last one.
[Status](docs/status.md) says what comes next. A version that developers can install from npm is
[planned](docs/publishing-plan.md) as a trial after V0.6, and officially with V1.0.

## Development

Requires Node.js 22.13 or later for development.

| Command | Does |
| --- | --- |
| `npm ci` | Installs the dependencies; run it first |
| `npm run typecheck` | Checks the types |
| `npm run lint` | Checks the code rules, folder imports and formatting |
| `npm test` | Runs all tests that do not need .NET |
| `npm run test:e2e` | Builds the tool, runs it, and compares the generated projects with Express; needs .NET 10 |
| `npm run build` | Compiles the tool to `dist/` |
| `node dist/cli/index.js --help` | Runs the built tool |

## Code organization

| Folder | Does |
| --- | --- |
| `src/cli/` | Receives the user's command |
| `src/analysis/` | Reads the Express project |
| `src/generation/` | Writes the C# code |
| `src/models/` | Holds the data that the parts share |
| `templates/aspnet/` | Holds the C# files with places to fill in |

The [`engine-architecture`](.claude/skills/engine-architecture/SKILL.md) skill shows the folders
inside each part. The
[`aspnet-generation`](.claude/skills/aspnet-generation/SKILL.md) skill describes the
generated project. The code follows ten [readability rules](.claude/skills/clean-code/SKILL.md).
