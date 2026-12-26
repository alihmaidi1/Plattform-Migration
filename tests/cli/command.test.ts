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

const PRETEND_TERMINAL = `
import { WriteStream } from "node:tty";
const { getColorDepth, hasColors } = WriteStream.prototype;
Object.assign(process.stderr, { isTTY: true, getColorDepth, hasColors });`;

it.each(["--version", "-v"])("shows the version of the package with %s", (option) => {
  expect(run([option])).toEqual({ code: 0, output: `${version}\n`, errors: "" });
});

it.each([[["--help"]], [["-h"]], [[]]])("shows the help with %j", (args) => {
  expect(run(args)).toEqual({ code: 0, output: HELP, errors: "" });
});

it.each([
  [["scan"], 'unknown command "scan".\nThis version has no commands yet.\n\n  fmigration --help'],
  [
    ["scna", "./shop"],
    'unknown command "scna".\nThis version has no commands yet.\n\n  fmigration --help',
  ],
  [["--verson"], 'unknown option "--verson".\nDid you mean "--version"?\n\n  fmigration --version'],
  [["-x"], 'unknown option "-x".\nThe help lists every option:\n\n  fmigration --help'],
])("does not pretend that %j worked", (args, message) => {
  expect(run(args)).toEqual({ code: 2, output: "", errors: `Error: ${message}\n` });
});

it.each(["18.20.8", "22.9.0", "22.12.0"])("refuses Node.js %s", (node) => {
  expect(run(["--version"], { node })).toEqual({
    code: 1,
    output: "",
    errors: `Error: ${tooOld(node)}`,
  });
});

it("shows the word Error in red at a terminal", () => {
  const { errors } = run([], { node: "18.20.8", terminal: true });

  expect(errors).toBe(`\u001b[31mError:\u001b[39m ${tooOld("18.20.8")}`);
});

it("shows no colors at a terminal when NO_COLOR is set", () => {
  const { errors } = run([], { node: "18.20.8", terminal: true, env: { NO_COLOR: "1" } });

  expect(errors).toBe(`Error: ${tooOld("18.20.8")}`);
});

it.each(["22.13.0", "22.13.1", "26.0.0", "100.0.0"])("accepts Node.js %s", (node) => {
  expect(run(["--version"], { node }).code).toBe(0);
});

function tooOld(node: string): string {
  return (
    "fmigration needs Node.js 22.13.0 or later, but this version is older.\n" +
    `  ${node}\n\n` +
    "Install a newer version from https://nodejs.org and run the command again.\n"
  );
}

interface Situation {
  /** The version that Node.js pretends to be. */
  node?: string;
  /** Pretends that standard error is a terminal. Node.js still decides itself about the colors. */
  terminal?: boolean;
  env?: Record<string, string>;
}

/** Starts the built command in another folder, as a user does. */
function run(args: readonly string[], situation: Situation = {}) {
  const { node = process.versions.node, terminal = false, env = {} } = situation;
  const pretend = [
    `Object.defineProperty(process.versions, "node", { value: "${node}" });`,
    terminal ? PRETEND_TERMINAL : "",
  ].join("\n");
  const started = spawnSync(
    process.execPath,
    [
      `--import=data:text/javascript,${encodeURIComponent(pretend)}`,
      join(root, bin.fmigration),
      ...args,
    ],
    { cwd: tmpdir(), encoding: "utf8", env: { ...withoutColorSettings(), ...env } },
  );
  return { code: started.status, output: started.stdout, errors: started.stderr };
}

/** The computer that runs the tests may have its own wishes about colors. */
function withoutColorSettings(): NodeJS.ProcessEnv {
  const settings = ["NO_COLOR", "NODE_DISABLE_COLORS", "FORCE_COLOR", "CI"];
  const others = Object.entries(process.env).filter(([name]) => !settings.includes(name));
  return { ...Object.fromEntries(others), TERM: "xterm-256color" };
}
