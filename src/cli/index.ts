#!/usr/bin/env node
import { isOlderVersion } from "./is-older-version.js";
import { loadPackage } from "./load-package.js";
import type { Outcome } from "./outcome.js";
import { reportFault, reportUnwrittenOutput } from "./report-fault.js";
import { reportOldNode } from "./report-old-node.js";
import { showOutcome } from "./show-outcome.js";

const args = process.argv.slice(2);

process.stdout.on("error", (error: Error) => {
  // `fmigration scan ./shop | head -1` closes the output early. The reader has what it wanted.
  if ("code" in error && error.code === "EPIPE") return;
  finish({ kind: "problem", problem: reportUnwrittenOutput(error) });
});

finish(await runTool());

function finish(outcome: Outcome): void {
  process.exitCode = showOutcome(outcome);
}

/** The only place that catches a fault of the tool. */
async function runTool(): Promise<Outcome> {
  try {
    const { version, oldestNode } = loadPackage();
    const currentNode = process.versions.node;
    if (isOlderVersion(currentNode, oldestNode)) {
      return { kind: "problem", problem: reportOldNode(currentNode, oldestNode) };
    }
    // Loaded only now, because Commander does not promise to load on an old Node.js.
    const { runProgram } = await import("./run-program.js");
    return await runProgram(version, args);
  } catch (error) {
    // Read here and not by Commander, because the fault may come before Commander has read anything.
    return { kind: "problem", problem: reportFault(error, args.includes("--debug")) };
  }
}
