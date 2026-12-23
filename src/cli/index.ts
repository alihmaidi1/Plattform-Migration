#!/usr/bin/env node
import { explainFault } from "./explain-fault.js";
import { createProgram, runProgram } from "./program.js";

// The reader of the output may leave early, as `head` does. The conversion is not affected.
process.stdout.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code !== "EPIPE") throw error;
});

try {
  await runProgram(createProgram(), process.argv.slice(2));
} catch (error) {
  console.error(explainFault(error));
  process.exitCode = 2;
}
