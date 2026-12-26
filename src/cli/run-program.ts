import { Command } from "commander";
import { addScan } from "./add-scan.js";
import { type End, runCommand } from "./run-command.js";
import { showOutcome } from "./show-outcome.js";

/** Runs what the user typed after the name of the tool, and returns the exit code. */
export function runProgram(version: string, args: readonly string[]): number {
  return showOutcome(runCommand((end) => createProgram(version, end), args));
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
  addScan(program, end);
  return program;
}
