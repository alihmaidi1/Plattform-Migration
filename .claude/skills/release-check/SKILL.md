---
name: release-check
description: Checklist for finishing and publishing a release of fmigration. Use when preparing, checking or publishing a version such as V0.1, writing the changelog, setting the version number, or reviewing the skills at the end of a release.
---

# Checking a release

A release is ready when every gate below was checked on the commit that will be published.
"It passed last week" does not count. Section numbers refer to the specification, v1.4.

Publishing cannot be taken back, because others may already have the version. Prepare
everything, then wait for Ali's yes to the publication itself. A yes to a pull request or to
"start the release" is not that yes.

## 1. Gates (39.3, 42.4)

Start from an up to date `main` with no open pull request that belongs to the release.

| Gate | How it is checked |
| --- | --- |
| Acceptance criteria | Take them from the plans of the release. Name the test or command that proves each one. Do not reword a criterion |
| All tests, old and new | The check commands in `CLAUDE.md`, and the checks of the commit on GitHub |
| No test was loosened | `git diff <last tag> -- tests`. Read every removed line and every new `skip`. For the first release, compare with the commit of the base |
| Lines that no test reaches | "Finding what no test reaches" in `migration-testing` |
| Dependencies | "Vulnerabilities" in `dependency-management` |
| The README works | Follow it exactly as written in an empty folder, on Linux and Windows |
| The package | `npm publish --dry-run` lists only the built command, README, changelog, licence and `package.json`, and publishes nothing |
| Both trial projects | Install what `npm pack` makes, run it on each and show both results (D-044) |
| The source is unchanged | Compare hashes of the source folder before and after that run |
| Limits are documented | The README says what the release does not do yet. From V0.3 on, `docs/supported-patterns.md` has every limit |
| Open decisions | List each decision that is still `Proposed` for Ali, in plain words. Publishing it makes users depend on it |

When a gate fails, fix the cause in its own pull request first, then check again. Say which
gate was not run and why. Never leave one out silently.

## 2. Review every skill (D-010)

Go through every folder in `.claude/skills/` and the agents. Compare each with the code, not
with your memory of it:

1. Does every path, function, command and code that it names still exist?
2. Does it copy code that lives in `src/` or `tests/`? Replace the copy with a
   link, and keep the reason. Copies drift without anybody noticing.
3. Does another skill give the same rule, or the opposite one? Keep it in one place.
4. Was anything in it wrong or missing while this release was built?

Then keep, update, merge or delete it. Put the result for each skill in the pull request.
A skill that this release did not use stays, as long as it is right.

## 3. The release pull request

Merging it publishes the version, so say that in the pull request and to Ali, and do not merge
it before Ali agrees to publish.

- **Version:** V0.2 is `0.2.0` (D-019), and its tag is `fmigration-v0.2.0`, because the old tool has `v0.2.0` (D-050). Change it with
  `npm version <version> --no-git-tag-version`, which also updates the lockfile.
- **`CHANGELOG.md`:** a new entry at the top, with the date of publishing.
- **`README.md`, `docs/status.md`:** as in `project-docs`. `CLAUDE.md` also names the current release.
- **"Skills still due" in `docs/status.md`:** add what is due before the next release starts.
- **`docs/publishing-plan.md`:** read all of it and ask whether each step, date and condition is
  still right after what this release changed or showed. Update it in this pull request, and tell
  Ali what changed, or that nothing did.

### The changelog entry

It is for somebody who uses the tool and does not know its code:

- Start with what the user can do now. Then what is not supported, then what was tested.
- For a change in the output, show it as in "Pull requests that change the output" in
  `project-docs`.
- Leave out refactoring, skills and tools of the developers.
- Leave out bugs that no published version had.
- Results of tests are the ones from step 1, with the versions they ran on. They are evidence
  for those cases only (13.4).

## 4. Publish, after Ali's yes

Merging the release pull request publishes it (D-020). When the checks on `main` pass, the job
`Release` in `ci.yml` creates the tag and the GitHub release from the changelog entry. It does
so for every version in `package.json` that has no tag, so never change the version in another
pull request.

1. Before merging, read the text that will be published:
   `node .github/scripts/release-notes.mjs <version> alihmaidi1/Plattform-Migration`.
2. Merge, and wait until the job `Release` on `main` has passed. Sessions cannot create a
   release themselves.
3. Clone the new tag into an empty folder and pack it there. The list of files has to be the one from step 1.
4. Bring it to npm as `docs/publishing-plan.md` says. Only Ali can publish a version by hand. Send the commands for Windows, and never
   ask for a password, code or token.
5. Install the version from npm in an empty folder, by following only the README, and run it.
6. Send Ali the links.

Never move or delete a published tag. A mistake is fixed with a new version, such as `0.1.1`.
A number that was once on npm can never be used again, even when that version is deleted (D-043).
