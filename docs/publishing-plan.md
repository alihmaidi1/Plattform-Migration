# Plan: make the tool available to developers

Every release is published on npm, starting with V0.1 (D-043). Developers then install it with one command. The work belongs to
the last plan of V0.1.

## Ali decides first

| Choice | What to know |
| --- | --- |
| Licence | Without one, others may not use or change the code. MIT is proposed |
| Package name | It stays for good. `fmigration` is proposed, and was free on 2026-12-26. Check again |
| npm account | The package belongs to the account that publishes it. Turn on two-factor authentication |
| Version numbers | See below |

### The version numbers of the old tool

The tags `v0.1.0` and `v0.2.0` belong to the old tool. The job `Release` publishes only a version without a tag, so with `0.1.0` in
`package.json` it would say "already published" and do nothing. There are two ways out:

- Rename the old releases, for example to `old-v0.1.0`, which frees the numbers. This changes tags that are already public.
- Start the new tool with a number that is not taken, such as `0.3.0`. The names of the releases then no longer match the versions.

## Prepare the package

- Add the `LICENSE` file, and `license` and `repository` in `package.json`. Check that the licences of the dependencies allow it.
- Remove `private` from `package.json`, which blocks publishing.
- List in `files` only what users need: the built code, the README, the changelog and the licence. Without that list the package also
  holds the tests, the documents and the skills.
- Build before packing. A package that is made without a build has no command in it.
- The README starts with the installation and says plainly what the release does and what it does not do yet.
- Add an issue form that asks for the version, the command, the output and a small example. It warns people not to post secrets or
  private code.

## Publish

- The first version probably has to be published by hand, because npm sets up trusted publishing for a package that exists. Check this again then.
- After that, the job `Release` in `ci.yml` also publishes to npm, after the same checks. Use npm's
  [trusted publishing](https://docs.npmjs.com/trusted-publishers), so that no npm token is stored.
- Merging the release pull request stays the approval (D-020). It then publishes to both places, and the pull request has to say so.

## Done when

- The tests of the package run on what `npm pack` makes, not on the repository: install it in an empty folder on Linux and Windows, and run it.
- The same works with the version from npm, by following only the README.
- The package holds no tests, skills or secrets.

## After a release

- Turn each reported problem into a small test before fixing it. Never copy a user's project into the repository.
- A version on npm is not replaced. A mistake is fixed with a new version.
