---
name: ci-cd
description: Rules for the GitHub Actions workflow that checks every pull request. Use when changing .github/workflows/, adding a check, an operating system or a version to test, or when a check fails on GitHub.
---

# Checks on GitHub

Every pull request runs `.github/workflows/ci.yml`, and `main` accepts it only when the
required checks pass. On `main`, the job `Release` then publishes a new version; `release-check`
says how. The version `0.0.0` is never published.

## The same command everywhere

A step runs an npm script that a developer can run too. Then a failure on GitHub can be
repeated on a computer, and the rule has one place.

```yaml
# Wrong: nobody knows this command, and it can differ from `npm run lint`.
- run: npx eslint src --max-warnings 0

# Right
- run: npm run lint
```

- Order the steps from fast to slow, so that a small mistake shows early.
- Add a check only when it can stop a real mistake. Every check costs each pull request time.

## What runs where

- The oldest version of Node.js that `package.json` promises, not only the newest of its line.
  A promise that nobody tests is a guess.
- The active LTS line of Node.js.
- Windows, because users work there.

The check `Node 22` runs on exactly the oldest version (D-046). When the promised version changes, change `package.json`, the workflow, `README.md` and the
decision together.

## The name of a check

GitHub requires checks by name. A new or renamed check is not required until Ali adds that
name to the rule for `main`, and a required name that no longer exists blocks every pull
request. So keep names, and give the exact new name in the pull request and in the report to
Ali.

## When a check fails

1. Read the log of the failed step.
2. Run the same command locally. If it passes there, compare the versions, the operating
   system and the files that Git does not hold.
3. Fix the cause in the same pull request.

- Never remove a check, skip a test, or add `continue-on-error` or `|| true` to pass.
- Run a job again only after the log shows a cause outside the project, such as a download
  that failed. Once is enough. A test that fails now and then is a bug: find what it depends
  on, such as time, order or a port.

## Security

The repository is public, so anybody can open a pull request that runs in the workflow.

- Keep `permissions: contents: read`. A job that needs more gets it alone, with the reason.
  Only `Release` has more. It never runs for a pull request.
- No secrets in this workflow. Do not use `pull_request_target`, which would give the code of
  a stranger access to them.
- Do not put text from a pull request, such as its title or branch name, into a `run` step
  with `${{ }}`. It would run as a command. Pass it through `env`.
- Actions from `actions/` may use a version tag. Pin any other action to a full commit hash,
  because its owner can move a tag.
- Give every job `timeout-minutes`, so that a test that hangs ends.
