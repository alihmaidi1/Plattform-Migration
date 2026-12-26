---
name: project-docs
description: When and how to update the README, decision log, current status and roadmap. Use when finishing or pausing work, making a technical decision, changing what the tool does, or picking up where an earlier session stopped.
---

# Project documents

`README.md` tells a reader what the tool does now. The short files in `docs/` below let
a new session continue without asking again. Create each one the first time there is something to put in it.

| File | Answers | Update when |
| --- | --- | --- |
| `README.md` | What can the tool do today, and how is it run? | Every stage (slice) ends |
| `docs/status.md` | Where are we, and what is next? | A slice ends or work pauses |
| `docs/roadmap.md` | Which release brings what? | Ali changes the order, or work moves to another release |
| `docs/decisions.md` | Why is it done this way? | A choice is made that later work must follow |
| `docs/supported-patterns.md` | What does the tool understand and convert? Not there yet; V0.3 creates it | A pattern becomes supported, or a limitation is found |
| `CHANGELOG.md` | What changed for users in each version? | A release is prepared, see `release-check` |
| `docs/publishing-plan.md` | How and when does the tool come to npm? | A step or a choice in it changes. Every release checks it, see `release-check` |
| `docs/open-source-lessons.md` | What did we learn from other projects? | Ali names a project to learn from, or a postponed idea is used |

Update them in the same pull request as the code. Read `docs/status.md` first
when starting work.

## README.md

Update the Progress section after every stage, even when no command changed. Add
usage instructions once a command works. Keep it short and link to the other files
for details.

## docs/status.md

Describes the present only. Rewrite it each time and keep it under one page. Git
holds the history.

```md
# Status

Updated: YYYY-MM-DD
Latest release: <version, or none>. Next: <release>, <not started, or what is in progress>

## Works now
- ...

## Known gaps
- <what goes wrong and when, until it is fixed>

## In progress
- <slice>: <what is done, what remains, which branch>

## Next
- ...

## Open questions
- <question>, waiting for <whom>
```

List something under "Works now" only if a test proves it. Say so when a test is
failing or was not run.

## docs/decisions.md

Add new entries at the end. Do not edit or delete an accepted entry. Those
about the old tool were closed once, with D-040. If a
decision changes, add a new entry and set the old one's status to
`Replaced by D-NNN`, or to `Accepted, partly replaced by D-NNN` when a part of it still holds.

```md
## D-001: <decision in one sentence>

- Date: YYYY-MM-DD
- Status: Proposed | Accepted | Accepted, partly replaced by D-NNN | Replaced by D-NNN
- Context: <the problem, in one or two sentences>
- Decision: <what we do>
- Reason: <why, and which alternative was rejected>
- Consequence: <what this makes harder, or when to revisit it>
```

Record a decision when it picks between real alternatives and affects later
work, such as a library, a version, an output layout or how to treat a behavior
difference. Skip choices that the code makes obvious and rules that the
specification already sets.

Mark a decision `Accepted` only when the user made or confirmed it. Otherwise
it is `Proposed`, and it also goes under "Open questions" in the status file.

## docs/supported-patterns.md

```md
# Supported patterns

| Source pattern | Since | Result | Fixture |
| --- | --- | --- | --- |

## Reported as unsupported

| Source pattern | Diagnostic code | Planned release |
| --- | --- | --- |

## Differences in the generated project

| Case | Express | Generated project |
| --- | --- | --- |
```

- A supported row needs a fixture with a passing test.
- Codes must match the ones in the code.
- A difference is a change in observable behavior. Link its decision, or say that it has
  none yet. A difference that is not in the list is a bug.

## Pull requests that change the output

When the same command now gives another report or other files, show it in the description
with one small example, so that the change can be judged without reading the code:

1. The source or the command.
2. The result before the change.
3. The result after it.

Copy both results from real runs, never from memory. When the output stays the same, say so
in one line instead.

## Writing rules

- Write facts, not a diary: no "today I tried".
- Give each fact one home and link to it from elsewhere. `README.md` links to
  the supported patterns instead of copying them.
- Write sentences that stay true when the code grows. Do not count a list that can get
  longer ("the six skills"); name the list. Do not repeat a limit or a default; link to
  the place that sets it.
- A sentence about behavior is a claim. Back it with a test or a command that you ran, or
  leave it out.
- Do not copy text from the specification. Cite the section number.
- Never include secrets, credentials or content from a user's source project.
