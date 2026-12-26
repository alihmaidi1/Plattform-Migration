import { resolve } from "node:path";
import { type Command, InvalidArgumentError } from "commander";
import { runScan } from "../engine/index.js";
import { formatScanReport } from "./format-scan-report.js";
import type { Outcome } from "./outcome.js";
import type { End } from "./run-command.js";

export function addScan(program: Command, end: End): void {
  program
    .command("scan")
    .description("check that a folder is an Express + TypeScript project")
    .argument("<folder>", "the folder that holds package.json", refuseEmpty)
    .action((folder: string) => end(scan(folder)));
}

/** An empty variable in a script gives "", which would mean the current folder. */
function refuseEmpty(folder: string): string {
  if (folder.trim() === "") throw new InvalidArgumentError("The folder is empty.");
  return folder;
}

function scan(folder: string): Outcome {
  const result = runScan({ source: resolve(folder) });
  return result.ok
    ? { kind: "success", text: formatScanReport(result.value) }
    : { kind: "problem", problem: result.problem };
}
