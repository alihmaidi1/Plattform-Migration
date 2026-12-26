import { resolve } from "node:path";
import { type Command, InvalidArgumentError } from "commander";
import { formatScanReport } from "./format-scan-report.js";
import type { Outcome } from "./outcome.js";
import type { End } from "./run-command.js";
import { runEngine } from "./run-engine.js";

export function addScan(program: Command, end: End): void {
  program
    .command("scan")
    .description("check for an Express + TypeScript project")
    .argument("<folder>", "the folder that holds package.json", refuseEmpty)
    .option("--debug", "show the technical details of a fault")
    .action(async (folder: string) => end(await scan(folder)));
}

/** An empty variable in a script gives "", which would mean the current folder. */
function refuseEmpty(folder: string): string {
  if (folder.trim() === "") throw new InvalidArgumentError("The folder is empty.");
  return folder;
}

async function scan(folder: string): Promise<Outcome> {
  const result = await runEngine({ source: resolve(folder) });
  if (result === "stopped") return { kind: "stopped", filesNote: "Nothing was written." };
  return result.ok
    ? { kind: "success", text: formatScanReport(result.value) }
    : { kind: "problem", problem: result.problem };
}
