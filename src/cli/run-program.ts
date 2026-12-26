import { Command, CommanderError } from "commander";

/** Runs what the user typed after the name of the tool, and returns the exit code. */
export function runProgram(version: string, args: readonly string[]): number {
  const program = createProgram(version);
  try {
    program.parse(args, { from: "user" });
    return 0;
  } catch (error) {
    if (error instanceof CommanderError) return error.exitCode;
    throw error;
  }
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
