# Status

Updated: 2026-12-23
Release in progress: [V0.1](spec/releases/v0.1.md)

## Works now

- The `migration` command starts and prints its help and version. It has no
  `convert` command yet, so nothing is converted.
- Every pull request is type checked, linted, tested and built on Node.js 22 and
  26. Linting covers code rules, module boundaries and formatting (D-006).
- Claude has settings that allow the usual npm and dotnet commands, block its edit
  tools on `.env` files, and run the type check and tests after each edit to code.

## In progress

- Nothing.

## Next

1. First V0.1 slice: read a direct GET route from `hello-api` and extract its
   JSON response.
2. Once `hello-api` is approved, add a rule to `.claude/settings.json` that stops
   Claude from editing it.

Before V0.1 is released, add a release-check skill. Review agents wait until
there is code to review.

## Open questions

- None.
