# Changelog

What changed for users in each version, the newest first.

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
