import { resolve } from "node:path";
import { type Command, InvalidArgumentError } from "commander";
import type { End } from "./run-command.js";
import { runStep } from "./run-step.js";

/** The help lists the commands in this order. */
export function addCommands(program: Command, end: End): void {
  addCommand(program, "scan", "check for an Express + TypeScript project").action(
    async (folder: string) => end(await runStep({ step: "scan", source: resolve(folder) })),
  );

  addCommand(program, "describe", "say what each part does (not ready yet)").action(
    async (folder: string) => end(await runStep({ step: "describe", source: resolve(folder) })),
  );

  addCommand(program, "plan", "propose the new project (not ready yet)").action(
    async (folder: string) => end(await runStep({ step: "plan", source: resolve(folder) })),
  );

  addCommand(program, "convert", "write the new project (not ready yet)")
    .argument("<output>", "the folder for the new project", refuseEmpty)
    .action(async (folder: string, output: string) =>
      end(await runStep({ step: "convert", source: resolve(folder), output: resolve(output) })),
    );
}

/** What all commands have in common. */
function addCommand(program: Command, name: string, description: string): Command {
  return program
    .command(name)
    .description(description)
    .argument("<folder>", "the folder that holds package.json", refuseEmpty)
    .option("--debug", "show the technical details of a fault");
}

/** An empty variable in a script gives "", which would mean the current folder. */
function refuseEmpty(folder: string): string {
  if (folder.trim() === "") throw new InvalidArgumentError("The folder is empty.");
  return folder;
}
