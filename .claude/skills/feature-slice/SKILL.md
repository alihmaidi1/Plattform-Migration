---
name: feature-slice
description: Steps for delivering one capability of fmigration from scope to tested result. Use when starting, planning or resuming any plan or feature, or when a request may belong to a later release.
---

# Delivering a feature slice

A slice is the smallest change that gives a developer something to try, from the command to a tested result. A release is cut into
slices, and `docs/status.md` lists them. Work on one at a time, and start the next only after Ali has tried and approved the last. Give Ali the
commands for Windows and the output to expect. Trying a branch starts with `npm ci`, `npm run build` and `npm link`.

## 1. Set the scope

Read `docs/status.md`, then write down, in a few lines:

- **Capability:** one sentence, such as "A wrong command name gives a suggestion".
- **Release:** the one in `docs/roadmap.md` that it belongs to.
- **Acceptance criteria:** results that a test can check.
- **Out of scope:** the nearest cases that are left for later.

If the capability belongs to a later release, stop and tell the user which one. Build it early only when they decide to. If it needs a part
or tool from a later release, look for a smaller slice first.

If the slice cannot be described in one sentence, split it. Split by what the developer can do, not by layer: "the messages of
all commands" gives nothing that runs.

## 2. Prepare the example first

Write the example and its expected result as a test before the code. Include at least one near miss. See `migration-testing`.

See the test fail for the expected reason. A new test that already passes means that the capability exists or the test checks nothing.

## 3. Implement the thinnest path

Follow `engine-architecture` for where code goes and `clean-code` for how it is written.

- Look first for code that already does part of it, and extend that code. See "One question, one owner" in `engine-architecture`.
- Write only what the acceptance criteria need.
- What is not handled is reported to the user. This is part of the slice, not a follow-up.
- Put unrelated problems you notice in the status file. Do not fix them here.

## 4. Verify

1. The new tests pass, at the levels the slice touches, and so does `npm run lint`.
2. Every earlier test passes.
3. A slice that reads a project was tried on both trial projects, and both results are shown (D-044).
4. The source folder is unchanged.

If a step cannot run, for example because a tool is missing, say so. Do
not report the slice as done.

## 5. Close the slice

- Update `README.md` and the project documents as described in `project-docs`, in
  the same pull request.
- In the pull request, list the acceptance criteria with the result of each,
  and what stays for later.

A slice is done when all acceptance criteria pass. If one cannot be met, report
it and ask. Do not reword the criterion to fit the code.
