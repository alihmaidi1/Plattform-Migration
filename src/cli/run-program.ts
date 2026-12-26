import { Command } from "commander";
import { NO_COMMANDS_YET } from "./report-wrong-command.js";
import { runCommand } from "./run-command.js";
import { showOutcome } from "./show-outcome.js";

/** Runs what the user typed after the name of the tool, and returns the exit code. */
export function runProgram(version: string, args: readonly string[]): number {
  return showOutcome(runCommand(createProgram(version), args));
}

function createProgram(version: string): Command {
  const program = new Command("fmigration")
    .description("Reads an Express.js + TypeScript project and writes an ASP.NET Core project.")
    .version(version, "-v, --version", "show the version")
    .helpOption("-h, --help", "show this help")
    .addHelpText("after", `\n${NO_COMMANDS_YET}`);
  return program.action(() => {
    program.outputHelp();
  });
}
