# Universal Software Migration Platform

A command line tool that reads an Express.js + TypeScript project and generates
an ASP.NET Core + C# project with the same observable behavior.

It does not convert anything yet. See [the current status](docs/status.md),
[the supported patterns](docs/supported-patterns.md) and
[the scope of V0.1](docs/spec/releases/v0.1.md).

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
