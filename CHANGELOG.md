# Changelog

What changed for users in each version, the newest first.

## 0.2.0 - 2026-12-24

V0.2, basic CRUD. The tool now converts a small API that reads, adds, changes and removes records in
memory, also when its code is spread over several files.

### What it can do now

- Convert POST, PUT, PATCH and DELETE next to GET.
- Use values of the path, the query and a JSON body, in answers and in conditions with `if`.
- Follow functions into any TypeScript file of the project: the function of a route, functions that
  compute a value, and functions that send the answer, such as `sendNotFound(res)`.
- Convert lists of records in memory, with searching, adding, changing and removing, and a number for
  new IDs. Each list gets a model class.
- Convert middleware that you wrote yourself, such as a check of a key, on a route or with
  `app.use(...)`.
- End the report with an inventory. Every function, value and line that runs at the start is converted,
  not converted or not used, so nothing is left out in silence.

For example, this route was reported in V0.1:

```ts
app.delete("/students/:id", (req, res) => {
  const index = students.findIndex((student) => student.id === Number(req.params.id));
  if (index === -1) return res.status(404).json({ error: "Not found" });
  students.splice(index, 1);
  res.status(204).send();
});
```

Now it becomes:

```csharp
[HttpDelete("/students/{id}")]
public IActionResult DeleteById(string id)
{
    double index = AppData.Students.FindIndex(student => student.Id == id.ToNumber());

    if (index == -1)
    {
        return StatusCode(404, new
        {
            error = "Not found",
        });
    }

    AppData.Students.Splice(index);

    return NoContent();
}
```

### What is different for projects that V0.1 converted

- A method that a known path does not have answers 404, as in Express. It was 405.
- `HEAD` and `OPTIONS` on a converted route answer 404. They were 405. Express answers 200.
- `Program.cs` has a few more lines, and a folder `Support/` appears when the routes need it.

### What it cannot do yet

- Routers, databases, `async` functions, classes, calculations and libraries such as `cors` are reported,
  not converted. A route below such a library is left out, because the tool cannot know what it does.
- Middleware that reads a header, writes to the console or sets `req.user` is reported.
- No DTO classes are written. They are planned for V0.3. The new project accepts what Express accepts, such as a number as a name.
- What the inventory lists as not converted, such as a job that starts with the app, is not in the new project.

[Supported patterns](docs/supported-patterns.md) has the full list, with the known limitations.

### Tested

- 957 automated tests pass on Linux, and one was skipped.
- Generated projects build without warnings on .NET 10. Their status, content type and JSON were the
  same as from Express 5.3.0 and 4.22.3, for both example projects and for apps that use each pattern
  above with unusual names and values. Two requests with an unfinished content type differ from
  Express 4, as the list of differences says.
- Node.js 22 and 26 on Linux, and Node.js 26 on Windows.

This is evidence for the tested cases, not for every project.

## 0.1.0 - 2026-12-23

The first release, V0.1. `migration convert <source> <output>` reads an Express project in
TypeScript and writes an ASP.NET Core project with controllers.

### What it can do

- Convert GET routes that send fixed JSON, with or without a fixed status, from projects on
  Express 4 or 5.
- Report every route that it does not convert, with the file and line and the reason.
- Leave out a route when earlier code that is not converted, such as a login check, may protect
  or change it.
- Copy the comments directly above a route to the C# code, and list those that it does not copy.
- Keep your files safe: the source is only read, and an existing file is never overwritten.

### What it cannot do yet

- POST, PUT, PATCH and DELETE, route parameters, routers, middleware and computed answers are
  reported, not converted.
- The generated project answers differently in a few cases, such as `HEAD` requests, `ETag` and
  unknown routes.

[Supported patterns](docs/supported-patterns.md) has the full list, with the known limitations.

### Tested

- All 350 automated tests pass on Linux.
- Generated projects build without warnings on .NET 10. Their status, content type and JSON were
  the same as from Express 5.3.0 and 4.22.3, for the example project and for an app with unusual
  names and values.
- Node.js 22 and 26 on Linux, and Node.js 26 on Windows.

This is evidence for the tested cases, not for every project.
