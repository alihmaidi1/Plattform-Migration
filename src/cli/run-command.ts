import { type Command, CommanderError } from "commander";
import type { Outcome } from "./outcome.js";
import { reportWrongCommand } from "./report-wrong-command.js";

/** Lets Commander read what the user typed. When it is written wrong, no command runs. */
export function runCommand(program: Command, args: readonly string[]): Outcome {
  const caught = catchOutput(program);
  try {
    program.parse(args, { from: "user" });
  } catch (error) {
    if (!(error instanceof CommanderError)) throw error;
    // Help and version also stop here, with 0.
    if (error.exitCode !== 0) {
      return { kind: "wrong-command", problem: reportWrongCommand(error, caught.stoppedAt) };
    }
  }
  return { kind: "success", text: caught.text.trimEnd() };
}

/** Commander prints and ends the process by itself. This collects both instead, while it reads the command. */
function catchOutput(program: Command): { text: string; stoppedAt: Command } {
  const caught = { text: "", stoppedAt: program };
  for (const command of [program, ...program.commands]) {
    command
      .configureOutput({
        writeOut: (part) => {
          caught.text += part;
        },
        outputError: () => {
          // Our own message comes from the outcome.
        },
      })
      .exitOverride((error) => {
        caught.stoppedAt = command;
        throw error;
      });
  }
  return caught;
}
