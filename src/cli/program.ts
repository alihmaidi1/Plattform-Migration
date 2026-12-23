import { readFileSync } from "node:fs";
import { Command } from "commander";
import { type Conversion, convert } from "./convert.js";
import { formatReport } from "./format-report.js";
import { StopError } from "./stop-error.js";

// The relative path is the same from src/cli/ and from dist/cli/.
const packageJson = JSON.parse(
  readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
) as { version: string; description: string };

export function createProgram(): Command {
  const program = new Command("migration");
  program.description(packageJson.description).version(packageJson.version);
  program
    .command("convert")
    .description("Convert an Express project into a new ASP.NET Core project")
    .argument("<source>", "folder of the Express project, which is only read")
    .argument("<output>", "folder for the ASP.NET Core project")
    .action(runConvert);
  return program;
}

/** Runs the command with what the user typed after its name. Without anything, it prints the help. */
export async function runProgram(program: Command, args: readonly string[]): Promise<void> {
  await program.parseAsync(args.length > 0 ? args : ["--help"], { from: "user" });
}

function runConvert(source: string, output: string, _options: unknown, command: Command): void {
  try {
    const conversion = convert(source, output);
    command.configureOutput().writeOut?.(formatReport(conversion, output));
    if (conversion.routes.length === 0) throw new StopError(explainNoRoutes(conversion, source));
  } catch (error) {
    // Anything else is a bug, and its stack trace helps to find it.
    if (!(error instanceof StopError)) throw error;
    command.configureOutput().writeErr?.(`error: ${error.message}\n`);
    // Not command.error: it ends the process, which can cut off the report on Windows.
    process.exitCode = 1;
  }
}

function explainNoRoutes({ diagnostics }: Conversion, source: string): string {
  return diagnostics.length > 0
    ? "No route could be converted, so nothing was written."
    : `No Express routes were found in ${source}, so nothing was written.`;
}
