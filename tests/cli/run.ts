import { createProgram } from "../../src/cli/program.js";

/** Runs the command as a user would, and returns what it prints. */
export async function run(...args: string[]) {
  let stdout = "";
  let stderr = "";
  const program = createProgram();
  for (const command of [program, ...program.commands]) {
    command.exitOverride().configureOutput({
      writeOut: (text) => {
        stdout += text;
      },
      writeErr: (text) => {
        stderr += text;
      },
    });
  }
  let exitCode = 0;
  try {
    await program.parseAsync(args, { from: "user" });
  } catch (error) {
    exitCode = (error as { exitCode: number }).exitCode;
  }
  exitCode ||= Number(process.exitCode ?? 0);
  // Otherwise the test run itself would end as failed.
  process.exitCode = undefined;
  return { exitCode, stdout, stderr };
}
