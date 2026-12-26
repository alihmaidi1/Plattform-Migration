---
name: aspnet-generation
description: Facts about ASP.NET Core and its differences from Express that the generated project has to respect. Use when planning or writing C# output, choosing between ways of ASP.NET Core, or explaining why an answer differs from Express.
---

# The generated ASP.NET Core project

Lessons from the old tool, checked there with running servers. The new writer starts with V0.11, and this skill is then rewritten for
it. D-047 holds what Ali chose for the output. Do not take the layout or templates of the old tool.

## What decides the form

- **Stays as in the source:** the routes, the shape of the answers and the checks that the developer wrote.
- **How it is written:** the usual way of ASP.NET Core, on `net10.0` (D-004). Not how JavaScript works, and not an example project.
- A helper file that copies a habit of Express is a sign of a wrong turn. The old output needed nine of them.
- Which answers may differ from Express is decided with the first converted route.

Everything about ASP.NET Core stays in its own layer, see `engine-architecture`.

## Facts that cost time

- `NumberHandling = Strict`: without it ASP.NET Core reads `"22"` as a number, which passes the check of the developer.
- Fields of a request class have to be nullable. A missing one otherwise gets the message of ASP.NET Core and not the developer's.
- `int` for every number refuses `"age": 20.5`.
- A list in memory needs one lock from the search to the change. A lock around each single call still loses items.
- The usual JSON names turn `Message` into `message`. The shape of an answer has to stay.
- `{action}`, `{area}`, `{controller}`, `{handler}` and `{page}` in a path have a meaning of their own in ASP.NET Core.
- Names that differ only in case, such as `FooBarController.cs` and `FoobarController.cs`, are one file on Windows.
- `GetType` and `GetHashCode` are taken in every C# object.
- With MediatR 12.5.0, a pipeline behavior limited to `where TRequest : IRequest<TResponse>` silently skips commands without a response.
  Use `notnull`.
- Never build C# text from source values without escaping them.

## Known differences

Checked with Express 5 and .NET 10, most of them with Express 4 too:

| Case | Express | ASP.NET Core controller by default |
| --- | --- | --- |
| JSON key `Message` | `Message` | `message`, unless `PropertyNamingPolicy = null` |
| `res.json(null)` | 200 with body `null` | `Ok(null)` gives 204 with no body |
| `res.json("hi")` | JSON | `Ok("hi")` gives `text/plain` |
| `HEAD` on a GET route | 200 | 405 with `[HttpGet]` only |
| `OPTIONS` on a known path | 200 with an `Allow` header | 405 |
| `POST` on a GET-only route | 404 | 405 |
| Path value of only spaces, `/a/%20` | The spaces | 400 |
| Name of a query value in another case | Another name | The same name |
| `/m/top` with the routes `/:a/top`, then `/m/:id` | The first route | The more specific one, `/m/{id}` |
| Encoded slash in a path value, `a%2Fb` | `a/b` | `a%2Fb` |
| Body with a number where the class has a `string` | Accepted | 400 |
| Broken JSON for an unknown path | 400 | 404 |
| `req.body.name` without a body | 500 in Express 5, missing in Express 4 | 415 with `[FromBody]` |
| Unknown route | 404 with an HTML body | 404 with an empty body |
| `If-None-Match` with the current `ETag` | 304 | 200, and no `ETag` is sent |
| Path that starts with `/~` | Served | The application does not start |
| Text with half of a surrogate pair | Sent as it is | Sent as `\ufffd` |

Path matching ignores case and a trailing slash in both, by default.

## Comments are not nodes

A comment of the source is lost unless somebody copies it. `typescript-ast` says how to find them.

## Checking the output

- `dotnet build` without warnings, and `dotnet format <project> --verify-no-changes`.
- Start the target with `dotnet <dir>/<Name>.dll --urls http://127.0.0.1:<port>`. `dotnet run` starts a child process that can survive `kill()`.
- In a cloud thread, install the SDK with `apt-get update && apt-get install -y dotnet-sdk-10.0`.
