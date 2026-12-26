#!/usr/bin/env node
import { isOlderVersion } from "./is-older-version.js";
import { loadPackage } from "./load-package.js";
import { reportOldNode } from "./report-old-node.js";
import { showOutcome } from "./show-outcome.js";

const { version, oldestNode } = loadPackage();
const currentNode = process.versions.node;

if (isOlderVersion(currentNode, oldestNode)) {
  const problem = reportOldNode(currentNode, oldestNode);
  process.exitCode = showOutcome({ kind: "problem", problem });
} else {
  // Loaded only now, because Commander does not promise to load on an old Node.js.
  const { runProgram } = await import("./run-program.js");
  process.exitCode = runProgram(version, process.argv.slice(2));
}
