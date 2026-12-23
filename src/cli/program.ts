import { readFileSync } from "node:fs";
import { Command } from "commander";

// The relative path is the same from src/cli/ and from dist/cli/.
const packageJson = JSON.parse(
  readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
) as { version: string; description: string };

export function createProgram(): Command {
  const program = new Command("migration");
  return program
    .description(packageJson.description)
    .version(packageJson.version)
    .action(() => program.outputHelp());
}
