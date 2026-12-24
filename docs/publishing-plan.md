# Plan: make the tool available to developers

A stage of its own, next to the releases of the specification (D-022). Today people have to
clone the repository and build the tool. After this stage they install it with npm.

| Step | When | For whom |
| --- | --- | --- |
| 1. Trial version | After V0.6 is released | Developers who want to try it on real projects and report problems |
| 2. Official version | With V1.0 | Everybody whose project fits the supported patterns |

Until step 1, versions are published on GitHub only (D-019).

## Why not earlier

Before V0.6 the tool cannot convert a project with a database, so most real projects would give
a poor result. V0.2 to V0.5 add the routes and the logic, and V0.6 adds the database. External
libraries, such as `jsonwebtoken`, get their rules in V0.8, so the trial version still reports them
([roadmap](roadmap.md)). V0.9 adds the validation of the result, and V1.0 is the first release that the specification calls stable.

## Known limit of the trial version

Rules for libraries come in V0.8. Until then the tool does not convert a route that comes after an
unsupported library, such as `app.use(cors())`, because it cannot know what the library does to it
(D-011). For some projects nothing is converted, and the report names the line. On 2026-12-23 Ali
decided to keep the trial version after V0.6 all the same. The README of the package says this at the
start, next to what the tool converts.

## Step 1: trial version

### Ali decides first

| Choice | What to know |
| --- | --- |
| Licence | Without one, others may not use or change the code. It has to be chosen before the first version on npm |
| Package name | It stays for good. `universal-software-migration-platform` was free on 2026-12-23, `migration` was taken. Check again |
| npm account | The package belongs to the account that publishes it. Turn on two-factor authentication |

### Prepare the package

- Add the `LICENSE` file, and `license` and `repository` in `package.json`. Check that the
  licences of the dependencies allow it.
- Remove `private` from `package.json`, which blocks publishing.
- List in `files` only what users need: `dist/`, `templates/`, the README, the changelog and the
  licence. Without that list the package also holds the tests, the documents and the skills.
- Build before packing. A package that is made without a build has no command in it.
- Check that the command name `migration` does not collide with another tool that users have.
- The README starts with the installation from npm and says that this is a trial version, what it
  converts and what it does not.
- Add an issue form that asks for the version, the command, the report and a small example. It
  warns people not to post secrets or private code.

### Publish

- The job `Release` in `ci.yml` also publishes to npm, after the same checks. Use npm's
  [trusted publishing](https://docs.npmjs.com/trusted-publishers), so that no npm token is
  stored. Read its requirements again then, such as the versions of npm and Node.js, and whether
  the first version has to be published by hand.
- The trial version has the tag `beta`, so that people choose it on purpose. Check which version
  a plain `npm install` gives.
- Merging the release pull request stays the approval (D-020). It then publishes to both places,
  and the pull request has to say so.
- V0.7 to V0.9 are published in the same way, as trial versions.

### Done when

- The tests of the package run on what `npm pack` makes, not on the repository: install it in an
  empty folder on Linux and Windows, run `--version` and convert one fixture.
- The same works with the version from npm, by following only the README.
- The package holds no tests, skills or secrets.
- Every known limitation is in [supported patterns](supported-patterns.md).
- Somebody who did not work on the tool has converted a project with it.

## Between the steps

- Turn each reported problem into a small fixture before fixing it. Never copy a user's project
  into the repository.
- A pattern that many people miss is a suggestion for Ali, not a change of the plan.
- A version on npm is not replaced. A mistake is fixed with a new version.

## Step 2: official version

- V1.0 meets its [acceptance criteria](spec/releases/v1.0.md), and the gates in `release-check`
  pass.
- No reported problem is open in which the tool writes a wrong result without reporting it.
- The commands, options and exit codes are settled. A change that breaks them needs version 2.
- The README describes installation, supported patterns and limitations without the word trial.
- `1.0.0` is published without the tag `beta`, so that a plain `npm install` gives it.

## Known today

Tried on 2026-12-24 with V0.2: the package from `npm pack` was installed in an empty folder on
Linux, printed its version and converted `student-crud`. It was 423 KB with 670 files, among them the
tests, documents and skills. Nothing was published.
