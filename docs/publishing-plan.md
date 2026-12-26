# Plan: make the tool available to developers

Every release is published on npm, starting with V0.1 (D-043). Developers then install it with one command. The rules of npm below were
read in its documents on 2026-12-26.

## Decided

- The package is called `fmigration`, like the command (D-041), and has the MIT licence (D-049).
- The version on npm and in `package.json` is that of the release: V0.1 is `0.1.0`. The tag on GitHub is `fmigration-v0.1.0` (D-050).
- The package belongs to Ali's npm account, `alihajhmaidi`.

## What is ready

- `npm pack` builds from nothing and packs only what `files` in `package.json` lists. `tests/package/` installs the result and runs it.
- The licence is MIT (D-049). The only package that users install with it, Commander, has the same.
- An issue form asks for what is needed to repeat a problem, and warns not to post secrets or private code.

## Publish the first version by hand

npm connects a package with GitHub only when the package [already exists](https://docs.npmjs.com/cli/v11/commands/npm-trust/). So Ali publishes the
first version, after a yes for publishing and after the job `Release` has made the tag:

1. Create the [account](https://docs.npmjs.com/creating-a-new-npm-user-account/) and turn on
   [two-factor authentication](https://docs.npmjs.com/configuring-two-factor-authentication/). Windows Hello counts as a security key.
   The email address becomes public with the package, so choose one for that.
   Keep the recovery codes away from the computer. A login with one of them blocks publishing for 72 hours.
2. In a fresh clone of the tag: `npm ci`, `npm run build`, then `npm login`, which opens the browser. Without the build npm warns that it finds
   no "bin file", although it builds one before it publishes.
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
