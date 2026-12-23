# Universal Software Migration Platform

The goal is a command line tool that reads an Express.js + TypeScript project and
generates an ASP.NET Core + C# project with the same observable behavior.

**Today it cannot convert a project yet.** The engine can read simple routes from an
Express project. Generating C# is the next stage.

## Example

From a route like this one:

```ts
app.get("/maintenance", (_req, res) => {
  res.status(503).json({ available: false, retryAfterSeconds: 30 });
});
```

the engine reads:

| Part | Value |
| --- | --- |
| Path | `/maintenance` |
| Status | `503` |
| JSON | `{ "available": false, "retryAfterSeconds": 30 }` |

It reports what it cannot convert, such as a POST route or a computed response,
with the file and line. It also reports a file that loads the app with
`require("./app")`, because routes added there are not read. A route that unsupported
code before it may affect, such as `app.use(checkLogin)`, is reported and not converted.
[Supported patterns](docs/supported-patterns.md) has the full list and the known
limitations.

## Progress

The current release is [V0.1](docs/spec/releases/v0.1.md), built in two stages:

| Stage | State |
| --- | --- |
| Read direct GET routes with a static JSON response | Done, but no command runs it yet |
| Add `migration convert` and generate the ASP.NET Core project | Not started |

[Status](docs/status.md) says what comes next.

## Development

Requires Node.js 22.13 or later for development.

| Command | Does |
| --- | --- |
| `npm ci` | Installs the dependencies; run it first |
| `npm run typecheck` | Checks the types |
| `npm run lint` | Checks the code rules, folder imports and formatting |
| `npm test` | Runs all tests |
| `npm run build` | Compiles the tool to `dist/` |
| `node dist/cli/index.js --help` | Runs the built tool, which only shows its help and version for now |

## Code organization

| Folder | Does |
| --- | --- |
| `src/cli/` | Receives the user's command |
| `src/analysis/` | Reads the Express project |
| `src/models/` | Holds the data that the parts share |

The C# generation gets its own folder, `src/generation/`, in the next stage. The
[`aspnet-generation`](.claude/skills/aspnet-generation/SKILL.md) skill shows the project
that it will write. The code follows ten [readability rules](.claude/skills/clean-code/SKILL.md).
