import { Command, CommanderError } from "commander";
import { EXIT_CODES } from "./outcome.js";
import { showOutcome } from "./show-outcome.js";

/** Runs what the user typed after the name of the tool, and returns the exit code. */
export function runProgram(version: string, args: readonly string[]): number {
  let text = "";
  const program = createProgram(version).configureOutput({
    writeOut: (part) => {
      text += part;
    },
  });
  try {
    program.parse(args, { from: "user" });
  } catch (error) {
    if (!(error instanceof CommanderError)) throw error;
    // Commander has already printed what is wrong. Plan 3 of V0.1 gives this our own message and code.
    if (error.exitCode !== 0) return EXIT_CODES.problem;
  }
  return showOutcome({ kind: "success", text: text.trimEnd() });
}

function createProgram(version: string): Command {
  const program = new Command("fmigration")
    .description("Reads an Express.js + TypeScript project and writes an ASP.NET Core project.")
    .version(version, "-v, --version", "show the version")
    .helpOption("-h, --help", "show this help")
    .addHelpText("after", "\nThis version has no commands yet.")
    // Commander would end the process itself, which can cut off output that is not written yet.
    .exitOverride();
  return program.action(() => {
    program.outputHelp();
  });
}
