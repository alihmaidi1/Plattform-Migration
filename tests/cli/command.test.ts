import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const { version, bin } = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
  version: string;
  bin: { fmigration: string };
};

const HELP = `Usage: fmigration [options] [command]

Will turn an Express.js + TypeScript project into an ASP.NET Core project.
This version only checks whether a folder holds such a project.

Options:
  -v, --version                        show the version
  -h, --help                           show this help

Commands:
  scan [options] <folder>              check for an Express + TypeScript project
  describe [options] <folder>          say what each part does (not ready yet)
  plan [options] <folder>              propose the new project (not ready yet)
  convert [options] <folder> <output>  write the new project (not ready yet)

Example:
  fmigration scan ./shop
`;

const CONVERT_HELP = `Usage: fmigration convert [options] <folder> <output>

write the new project (not ready yet)

Arguments:
  folder      the folder that holds package.json
  output      the folder for the new project

Options:
  --debug     show the technical details of a fault
  -h, --help  show this help
`;

const SCAN_HELP = `Usage: fmigration scan [options] <folder>

check for an Express + TypeScript project

Arguments:
  folder      the folder that holds package.json

Options:
  --debug     show the technical details of a fault
  -h, --help  show this help
`;

let work = "";

beforeAll(() => {
  // On macOS and Windows the real path can differ from the one of tmpdir().
  work = realpathSync.native(mkdtempSync(join(tmpdir(), "command-")));
  const dependencies = { express: "^5.1.0" };
  const devDependencies = { typescript: "~5.9.2" };
  mkdirSync(join(work, "my shop"));
  mkdirSync(join(work, "part"));
  writeFileSync(
    join(work, "my shop", "package.json"),
    JSON.stringify({ dependencies, devDependencies }),
  );
  writeFileSync(join(work, "part", "package.json"), JSON.stringify({ dependencies }));
  writeFileSync(join(work, "part", "tsconfig.json"), "{}");
});

afterAll(() => {
  rmSync(work, { recursive: true, force: true });
});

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
  ["scan", SCAN_HELP],
  [
    "describe",
    SCAN_HELP.replace("fmigration scan", "fmigration describe").replace(
      "check for an Express + TypeScript project",
      "say what each part does (not ready yet)",
    ),
  ],
  [
    "plan",
    SCAN_HELP.replace("fmigration scan", "fmigration plan").replace(
      "check for an Express + TypeScript project",
      "propose the new project (not ready yet)",
    ),
  ],
  ["convert", CONVERT_HELP],
])("shows the help of %s", (command, help) => {
  expect(run([command, "--help"])).toEqual({ code: 0, output: help, errors: "" });
});

it("finds the project from the folder where the command is started", () => {
  expect(run(["scan", "./my shop"], { startIn: work })).toEqual({
    code: 0,
    output: "Express project, written in TypeScript.\n  express     ^5.1.0\n  typescript  ~5.9.2\n",
    errors: "",
  });
});

it("says when the version of TypeScript is not in package.json", () => {
  expect(run(["scan", "./part"], { startIn: work }).output).toBe(
    "Express project, written in TypeScript.\n" +
      "  express     ^5.1.0\n  typescript  not in package.json\n",
  );
});

it.each([
  [["describe", "./my shop"]],
  [["plan", "./my shop"]],
  [["convert", "./my shop", "./new"]],
])("says that %j is not ready, ends with 1 and writes nothing", (args) => {
  const before = listFiles(work);

  expect(run([...args, "--debug"], { startIn: work })).toEqual({
    code: 1,
    output: "",
    errors:
      `Error: "${args[0] ?? ""}" is not ready in this version yet.\n` +
      "The folder is a suitable project, and nothing was written. Only the check of the\n" +
      "folder works so far. The roadmap shows what comes next:\n" +
      "  https://github.com/alihmaidi1/Plattform-Migration/blob/main/docs/roadmap.md\n",
  });
  expect(listFiles(work)).toEqual(before);
});

it.each([[["describe", "./shpo"]], [["plan", "./shpo"]], [["convert", "./shpo", "./new"]]])(
  "checks the folder first for %j",
  (args) => {
    expect(run(args, { startIn: work })).toEqual({
      code: 1,
      output: "",
      errors: `Error: folder not found.\n  ${join(work, "shpo")}\n\nCheck the path and try again.\n`,
    });
  },
);

it("shows the full path of a missing folder and ends with 1", () => {
  expect(run(["scan", "./shpo"], { startIn: work })).toEqual({
    code: 1,
    output: "",
    errors: `Error: folder not found.\n  ${join(work, "shpo")}\n\nCheck the path and try again.\n`,
  });
});

it.each([
  [["scan"], '"scan" needs a folder.\nWrite it after the command:\n\n  fmigration scan ./shop'],
  [["scna", "./shop"], 'unknown command "scna".\nDid you mean "scan"?\n\n  fmigration scan ./shop'],
  [
    ["scna", "--debug"],
    'unknown command "scna".\nDid you mean "scan"?\n\n  fmigration scan ./shop',
  ],
  [["scan", ""], '"scan" needs a folder.\nWrite it after the command:\n\n  fmigration scan ./shop'],
  [
    ["convert", "./shop", ""],
    '"convert" needs two folders.\nWrite the project first, and then the folder for the new one:\n\n' +
      "  fmigration convert ./shop ./shop-net",
  ],
  [
    ["help"],
    'unknown command "help".\nThe commands are: scan, describe, plan, convert.\n\n  fmigration --help',
  ],
  [
    ["scan", "./my", "shop"],
    '"scan" takes one folder, but got 2.\n  ./my\n  shop\n\n' +
      'If one path has a space in it, put it in quotes:\n  fmigration scan "./my shop"',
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

function listFiles(folder: string): string[] {
  return readdirSync(folder, { recursive: true, encoding: "utf8" }).sort();
}

function tooOld(node: string): string {
  return (
    "fmigration needs Node.js 22.13.0 or later, but this version is older.\n" +
    `  ${node}\n\n` +
    "Install a newer version from https://nodejs.org and run the command again.\n"
  );
}

interface Situation {
  startIn?: string;
  /** The version that Node.js pretends to be. */
  node?: string;
  /** Pretends that standard error is a terminal. Node.js still decides itself about the colors. */
  terminal?: boolean;
  env?: Record<string, string>;
}

/** Starts the built command in another folder, as a user does. */
function run(args: readonly string[], situation: Situation = {}) {
  const {
    startIn = tmpdir(),
    node = process.versions.node,
    terminal = false,
    env = {},
  } = situation;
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
    { cwd: startIn, encoding: "utf8", env: { ...withoutColorSettings(), ...env } },
  );
  return { code: started.status, output: started.stdout, errors: started.stderr };
}

/** The computer that runs the tests may have its own wishes about colors. */
function withoutColorSettings(): NodeJS.ProcessEnv {
  const settings = ["NO_COLOR", "NODE_DISABLE_COLORS", "FORCE_COLOR", "CI"];
  const others = Object.entries(process.env).filter(([name]) => !settings.includes(name));
  return { ...Object.fromEntries(others), TERM: "xterm-256color" };
}
