import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const { version, bin } = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
  version: string;
  bin: { fmigration: string };
};

const HELP = `Usage: fmigration [options]

Reads an Express.js + TypeScript project and writes an ASP.NET Core project.

Options:
  -v, --version  show the version
  -h, --help     show this help

This version has no commands yet.
`;

it.each(["--version", "-v"])("shows the version of the package with %s", (option) => {
  expect(run([option])).toEqual({ code: 0, output: `${version}\n`, errors: "" });
});

it.each([[["--help"]], [["-h"]], [[]]])("shows the help with %j", (args) => {
  expect(run(args)).toEqual({ code: 0, output: HELP, errors: "" });
});

it.each(["scan", "--verson"])("does not pretend that %s worked", (arg) => {
  const { code, output, errors } = run([arg]);

  expect(code).not.toBe(0);
  expect(output).toBe("");
  expect(errors).not.toBe("");
});

it.each(["18.20.8", "22.9.0", "22.12.0"])("refuses Node.js %s", (node) => {
  expect(run(["--version"], node)).toEqual({
    code: 1,
    output: "",
    errors:
      `Error: fmigration needs Node.js 22.13.0 or later, but this is ${node}.\n\n` +
      "Install a newer version from https://nodejs.org and run the command again.\n",
  });
});

it.each(["22.13.0", "22.13.1", "26.0.0", "100.0.0"])("accepts Node.js %s", (node) => {
  expect(run(["--version"], node).code).toBe(0);
});

/** Starts the built command in another folder, as a user does. `node` pretends to be that version. */
function run(args: readonly string[], node = process.versions.node) {
  const pretend = `Object.defineProperty(process.versions, "node", { value: "${node}" });`;
  const started = spawnSync(
    process.execPath,
    [
      `--import=data:text/javascript,${encodeURIComponent(pretend)}`,
      join(root, bin.fmigration),
      ...args,
    ],
    { cwd: tmpdir(), encoding: "utf8" },
  );
  return { code: started.status, output: started.stdout, errors: started.stderr };
}
