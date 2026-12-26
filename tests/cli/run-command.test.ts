import { Command } from "commander";
import { expect, it } from "vitest";
import type { Problem } from "../../src/cli/outcome.js";
import { runCommand } from "../../src/cli/run-command.js";

it.each<[string[], Problem]>([
  [
    ["scna", "./shop"],
    {
      what: 'unknown command "scna".',
      values: [],
      next: 'Did you mean "scan"?\n\n  fmigration scan ./shop',
    },
  ],
  [
    ["scna", "./shop", "--debug"],
    {
      what: 'unknown command "scna".',
      values: [],
      next: 'Did you mean "scan"?\n\n  fmigration scan ./shop',
    },
  ],
  [
    ["slan"],
    {
      what: 'unknown command "slan".',
      values: [],
      next: 'Did you mean "plan" or "scan"?\n\n  fmigration --help',
    },
  ],
  [
    ["./shop"],
    {
      what: 'unknown command "./shop".',
      values: [],
      next: "The commands are: scan, plan.\n\n  fmigration --help",
    },
  ],
  [
    ["--verson"],
    {
      what: 'unknown option "--verson".',
      values: [],
      next: 'Did you mean "--version"?\n\n  fmigration --version',
    },
  ],
  [
    ["scan", "./shop", "--hlep"],
    {
      what: 'unknown option "--hlep".',
      values: [],
      next: 'Did you mean "--help"?\n\n  fmigration scan ./shop --help',
    },
  ],
  [
    ["scan", "./shop", "--it's"],
    {
      what: 'unknown option "--it\'s".',
      values: [],
      next: "The help lists every option:\n\n  fmigration scan ./shop --help",
    },
  ],
  [
    ["plan", "--dees"],
    {
      what: 'unknown option "--dees".',
      values: [],
      next: 'Did you mean "--deep" or "--deer"?\n\n  fmigration plan ./shop --help',
    },
  ],
  [
    ["scan"],
    {
      what: '"scan" needs a folder.',
      values: [],
      next: "Write it after the command:\n\n  fmigration scan ./shop",
    },
  ],
  [
    ["scan", "./my", "متجر"],
    {
      what: '"scan" takes one folder, but got 2.',
      values: ["./my", "متجر"],
      next: 'If one path has a space in it, put it in quotes:\n  fmigration scan "./my shop"',
    },
  ],
])("explains %j and runs nothing", (args, problem) => {
  expect(runSample(args)).toEqual({ outcome: { kind: "wrong-command", problem }, folders: [] });
});

it("runs a command that is written right", () => {
  const { outcome, folders } = runSample(["scan", "./my shop"]);

  expect(outcome.kind).toBe("success");
  expect(folders).toEqual(["./my shop"]);
});

// The messages above tell the user to type these.
it.each([
  [["--help"]],
  [["--version"]],
  [["scan", "./shop", "--help"]],
  [["scan", "./shop", "--version"]],
])("accepts %j", (args) => {
  expect(runSample(args).outcome.kind).toBe("success");
});

it("does not hide a fault inside a command", () => {
  const program = new Command("fmigration");
  program.command("scan").action(() => {
    throw new Error("fault");
  });

  expect(() => runCommand(program, ["scan"])).toThrow("fault");
});

/** The tool has no command yet, so these exist only here. `folders` shows which ones really ran. */
function runSample(args: readonly string[]) {
  const folders: string[] = [];
  const save = (folder: string) => {
    folders.push(folder);
  };
  const program = new Command("fmigration").version("1.2.3").helpCommand(false);
  program.command("scan <folder>").action(save);
  program.command("plan <folder>").option("--deep").option("--deer").action(save);
  return { outcome: runCommand(program, args), folders };
}
