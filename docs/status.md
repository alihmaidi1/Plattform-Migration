# Status

Updated: 2026-12-23
Release in progress: [V0.1](spec/releases/v0.1.md)

## Works now

- Nothing in the engine. The repository holds the project rules, the
  specification and five skills, and no code.

## In progress

- Nothing.

## Next

1. Project scaffold: TypeScript, Vitest, the `migration` command and a GitHub
   check for every pull request.
2. Claude permissions and automatic checks, once build and test commands exist.
3. First V0.1 slice: read a direct GET route from `hello-api` and extract its
   JSON response.

Before V0.1 is released, add a release-check skill. Review agents wait until
there is code to review.

## Open questions

- Confirm TypeScript 6.0 for the engine ([D-003](decisions.md)), waiting for Ali.
- Confirm .NET 10 for the generated projects ([D-004](decisions.md)), waiting
  for Ali.
