import { Command } from "commander";
import { expect, it } from "vitest";
import { type End, runCommand } from "../../src/cli/run-command.js";
import type { Problem } from "../../src/engine/index.js";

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
      next: "The commands are: scan, plan, convert.\n\n  fmigration --help",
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
  [
    ["convrt", "./shop"],
    {
      what: 'unknown command "convrt".',
      values: [],
      next: 'Did you mean "convert"?\n\n  fmigration convert ./shop ./shop-net',
    },
  ],
  [
    ["convert", "./shop"],
    {
      what: '"convert" needs two folders.',
      values: [],
      next:
        "Write the project first, and then the folder for the new one:\n\n" +
        "  fmigration convert ./shop ./shop-net",
    },
  ],
  [
    ["convert", "./my", "shop", "./new"],
    {
      what: '"convert" takes two folders, but got 3.',
      values: ["./my", "shop", "./new"],
      next:
        "If one path has a space in it, put it in quotes:\n" +
        '  fmigration convert "./my shop" ./shop-net',
    },
  ],
  [
    ["convert", "./shop", "./new", "--hlep"],
    {
      what: 'unknown option "--hlep".',
      values: [],
      next: 'Did you mean "--help"?\n\n  fmigration convert ./shop ./shop-net --help',
    },
  ],
])("explains %j and runs nothing", async (args, problem) => {
  expect(await runSample(args)).toEqual({
    outcome: { kind: "wrong-command", problem },
    folders: [],
  });
});

it("runs a command that is written right", async () => {
  const { outcome, folders } = await runSample(["scan", "./my shop"]);

  expect(outcome).toEqual({ kind: "success", text: "ran" });
  expect(folders).toEqual(["./my shop"]);
});

it("passes on the problem of a command", async () => {
  const problem = { what: "folder not found.", values: ["./shpo"], next: "Check the path." };
  const createProgram = (end: End) => {
    const program = new Command("fmigration");
    program.command("scan").action(() => end({ kind: "problem", problem }));
    return program;
  };

  expect(await runCommand(createProgram, ["scan"])).toEqual({ kind: "problem", problem });
});

it("does not take a command that says nothing for a success", async () => {
  const createProgram = () => {
    const program = new Command("fmigration");
    program.command("scan").action(() => undefined);
    return program;
  };

  await expect(runCommand(createProgram, ["scan"])).rejects.toThrow("did not say how it ended");
});

// The messages above tell the user to type these.
it.each([
  [["--help"]],
  [["--version"]],
  [["scan", "./shop", "--help"]],
  [["scan", "./shop", "--version"]],
])("accepts %j", async (args) => {
  expect((await runSample(args)).outcome.kind).toBe("success");
});

it("does not hide a fault inside a command", async () => {
  const program = new Command("fmigration");
  program.command("scan").action(() => {
    throw new Error("fault");
  });

  await expect(runCommand(() => program, ["scan"])).rejects.toThrow("fault");
});

/** The options of `plan` exist only here. `folders` shows which ones really ran. */
async function runSample(args: readonly string[]) {
  const folders: string[] = [];
  const createProgram = (end: End) => {
    const save = (folder: string) => {
      folders.push(folder);
      end({ kind: "success", text: "ran" });
    };
    const program = new Command("fmigration").version("1.2.3").helpCommand(false);
    program.command("scan <folder>").action(save);
    program.command("plan <folder>").option("--deep").option("--deer").action(save);
    program.command("convert <folder> <output>").action(save);
    return program;
  };
  return { outcome: await runCommand(createProgram, args), folders };
}
