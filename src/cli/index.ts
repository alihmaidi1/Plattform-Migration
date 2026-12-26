#!/usr/bin/env node
import { isOlderVersion } from "./is-older-version.js";
import { loadPackage } from "./load-package.js";

const { version, oldestNode } = loadPackage();
const currentNode = process.versions.node;

if (isOlderVersion(currentNode, oldestNode)) {
  console.error(
    `Error: fmigration needs Node.js ${oldestNode} or later, but this is ${currentNode}.\n\n` +
      "Install a newer version from https://nodejs.org and run the command again.",
  );
  process.exitCode = 1;
} else {
  // Loaded only now, because Commander does not promise to load on an old Node.js.
  const { runProgram } = await import("./run-program.js");
  process.exitCode = runProgram(version, process.argv.slice(2));
}
