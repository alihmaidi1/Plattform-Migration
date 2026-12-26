import { Command } from "commander";
import { addCommands } from "./add-commands.js";
import type { Outcome } from "./outcome.js";
import { type End, runCommand } from "./run-command.js";

/** Runs what the user typed after the name of the tool. */
export function runProgram(version: string, args: readonly string[]): Promise<Outcome> {
  return runCommand((end) => createProgram(version, end), args);
}

function createProgram(version: string, end: End): Command {
  const program = new Command("fmigration")
    .description(
      "Will turn an Express.js + TypeScript project into an ASP.NET Core project.\n" +
        "This version only checks whether a folder holds such a project.",
    )
    .version(version, "-v, --version", "show the version")
    .helpOption("-h, --help", "show this help")
    .helpCommand(false)
    .addHelpText("after", "\nExample:\n  fmigration scan ./shop");
  addCommands(program, end);
  return program;
}
