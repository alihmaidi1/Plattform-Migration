# Universal Software Migration Platform

A command line tool that reads an Express.js + TypeScript project and generates
an ASP.NET Core + C# project with the same observable behavior.

## Progress

The tool cannot convert a project yet. The current release is
[V0.1](docs/spec/releases/v0.1.md), built in two stages:

| Stage | State |
| --- | --- |
| Read direct GET routes with a static JSON response | Done, but no command runs it yet |
| Add `migration convert` and generate the ASP.NET Core project | Not started |

From a route like this one, the engine reads the path, the status and the JSON:

```ts
app.get("/maintenance", (_req, res) => {
  res.status(503).json({ available: false, retryAfterSeconds: 30 });
});
```

It reports what it cannot convert, such as a POST route or a computed response,
with the file and line. [Supported patterns](docs/supported-patterns.md) has the
full list and the known limitations, and [Status](docs/status.md) says what comes
next.

## Code organization

| Folder | Does |
| --- | --- |
| `src/cli/` | Receives the user's command |
| `src/analysis/` | Reads the Express project |
| `src/models/` | Holds the data that the parts share |

The C# generation gets its own folder, `src/generation/`, in the next stage. Ten
rules keep the code readable. They are in the
[clean-code skill](.claude/skills/clean-code/SKILL.md), and `npm run lint` checks
the ones about imports and disk access.

## Development

Requires Node.js 22.13 or later for development.

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run build
node dist/cli/index.js --help
```
