---
name: feature-slice
description: Steps for delivering one engine capability from scope to tested result. Use when starting, planning or resuming any feature or new conversion pattern, or when a request may belong to a later release.
---

# Delivering a feature slice

A slice is the smallest change that takes one source pattern all the way from
reading to a tested ASP.NET Core result. Work on one slice at a time. Section
numbers refer to the Universal Software Migration Platform specification, v1.4.

## 1. Set the scope

Read `docs/status.md` if it exists, then write down, in a few lines:

- **Capability:** one sentence, such as "Convert a direct GET route that sets a
  literal status code".
- **Release:** the roadmap release it belongs to (sections 39 to 42).
- **Acceptance criteria:** results that a test can check. Start from the
  release's own criteria in the specification.
- **Out of scope:** the nearest patterns that will be reported as unsupported.

If the capability belongs to a later release, stop and tell the user which one.
Build it early only when they decide to. If it needs a module or tool from a
later release, look for a smaller slice first.

If the slice cannot be described in one sentence, split it. Split by source
pattern, not by layer: "analysis for all of CRUD" gives nothing that runs, while
"convert one POST route" does.

## 2. Prepare the example first

Add the source example and its expected result to a fixture before writing
engine code. Include at least one near miss that must be reported as
unsupported. See `migration-testing` for the layout.

Add the tests and see them fail for the expected reason. A new test that already
passes means that the capability exists or the test checks nothing.

## 3. Implement the thinnest path

Work in pipeline order: model, analysis, generation, CLI. Follow
`engine-architecture` for where code goes, `clean-code` for how it is written,
`typescript-ast` for analysis and `aspnet-generation` for the C# output.

- Look first for code that already does part of it, and extend that code. See "One
  question, one owner" in `engine-architecture`.
- Write only what the acceptance criteria need.
- Anything not handled gives a diagnostic. This is part of the slice, not a
  follow-up.
- Put unrelated problems you notice in the status file. Do not fix them here.

## 4. Verify

1. The new tests pass, at the levels the slice touches, and so does
   `npm run lint`.
2. Every earlier fixture passes.
3. The generated project builds, and its responses match the source or an accepted difference (D-037).
4. The source folder is unchanged.

If a step cannot run, for example because the .NET SDK is missing, say so. Do
not report the slice as done.

## 5. Close the slice

- Update `README.md` and the project documents as described in `project-docs`, in
  the same pull request.
- In the pull request, list the acceptance criteria with the result of each,
  and what stays unsupported.

A slice is done when all acceptance criteria pass. If one cannot be met, report
it and ask. Do not reword the criterion to fit the code.
