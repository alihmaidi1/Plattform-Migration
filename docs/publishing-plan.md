# Plan: make the tool available to developers

Every release is published on npm, starting with V0.1 (D-043). Developers then install it with one command. The rules of npm below were
read in its documents on 2026-12-26.

## Ali decides first

| Choice | What to know |
| --- | --- |
| Licence | Without one, others may not use or change the code. MIT is proposed |
| npm account | The package belongs to the account that publishes it. npm asks for two-factor authentication to publish |
| Tags on GitHub | See below |

The package is called `fmigration`, like the command (D-041). The name was free on 2026-12-26 and is only taken by publishing.

### The tags of the old tool

The version `0.1.0` is free on npm. Only the tags `v0.1.0` and `v0.2.0` on GitHub are taken, by the old tool. The job `Release` publishes only a
version without a tag, so today it would say "already published" and do nothing. The ways out:

| Way | Good | Bad |
| --- | --- | --- |
| The new tool tags as `fmigration-v0.1.0` (proposed) | V0.1 is `0.1.0` everywhere, and nothing that is public changes | Two forms of tags in one repository |
| Rename the old tags, for example to `old-v0.1.0` | One form of tags | Changes tags that are already public |
| Start with `0.3.0` | Nothing to change | The names of the releases never match the versions again |

The first way changes the job `Release` and `release-notes.mjs`.

## What is ready

- `npm pack` builds from nothing and packs only what `files` in `package.json` lists. `tests/package/` installs the result and runs it.
- The only package that users install with it, Commander, has the MIT licence.
- An issue form asks for what is needed to repeat a problem, and warns not to post secrets or private code.
- `private` stays in `package.json` until the release pull request, so that `0.0.0` cannot be published by mistake.

## The release pull request of V0.1

- Add the `LICENSE` file, `license` in `package.json`, and the file to the list in `tests/package/`.
- Remove `private`, set the version, write the changelog, and start the README with `npm install -g fmigration`.
- Follow `release-check`.

## Publish the first version by hand

npm connects a package with GitHub only when the package [already exists](https://docs.npmjs.com/cli/v11/commands/npm-trust/). So Ali publishes the
first version, after a yes for publishing and after the job `Release` has made the tag:

1. Create the [account](https://docs.npmjs.com/creating-a-new-npm-user-account/) and turn on
   [two-factor authentication](https://docs.npmjs.com/configuring-two-factor-authentication/). Windows Hello counts as a security key.
   The email address becomes public with the package, so choose one for that.
   Keep the recovery codes away from the computer. A login with one of them blocks publishing for 72 hours.
2. In a fresh clone of the tag: `npm ci`, then `npm login`, which opens the browser.
3. `npm publish --dry-run` shows the files and publishes nothing.
4. `npm publish`, and confirm in the browser.

Never put a password, code or token into a chat, an issue or a file. None of these steps needs that.

## Publish the later versions from GitHub

This is due with the release of V0.2:

- The job `Release` also runs `npm publish`, through [trusted publishing](https://docs.npmjs.com/trusted-publishers/). It then needs no
  stored token. The job needs `id-token: write`, Node.js 22.14 and npm 11.5.1 or later, and npm adds a proof of the origin by itself.
- Ali connects the package with this repository and `ci.yml` in its settings on npmjs.com, and allows `npm publish`. The connection
  expires when nothing is published through it within 2 days, so this is done right before the release, not after the first one.
- After the first version from GitHub, choose "Require two-factor authentication and disallow tokens" there.
- Merging the release pull request stays the approval (D-020). It then publishes to both places, and the pull request has to say so.

## Done when

- The version from npm works on Linux and Windows, by following only the README.

## After a release

- Turn each reported problem into a small test before fixing it. Never copy a user's project into the repository.
- A version on npm is not replaced. A mistake is fixed with a new version.
