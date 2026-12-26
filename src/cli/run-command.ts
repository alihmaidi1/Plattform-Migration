import { type Command, CommanderError } from "commander";
import type { Outcome } from "./outcome.js";
import { reportWrongCommand } from "./report-wrong-command.js";

/** A command calls this once with how it ended, because Commander does not pass on what a command returns. */
export type End = (outcome: Outcome) => void;

interface Caught {
  text: string;
  stoppedAt: Command | undefined;
  outcome: Outcome | undefined;
}

/** Lets Commander read what the user typed. When it is written wrong, no command runs. */
export async function runCommand(
  createProgram: (end: End) => Command,
  args: readonly string[],
): Promise<Outcome> {
  const caught: Caught = { text: "", stoppedAt: undefined, outcome: undefined };
  const program = createProgram((outcome) => {
    caught.outcome = outcome;
  });
  catchOutput(program, caught);
  try {
    await program.parseAsync(args, { from: "user" });
  } catch (error) {
    if (!(error instanceof CommanderError)) throw error;
    if (showsText(error)) return { kind: "success", text: caught.text.trimEnd() };
    const problem = reportWrongCommand(error, caught.stoppedAt ?? program);
    return { kind: "wrong-command", problem };
  }
  if (caught.outcome === undefined) throw new Error("A command did not say how it ended");
  return caught.outcome;
}

/** Help and version stop with 0. For `fmigration` alone, Commander shows the help but stops with 1. */
function showsText(error: CommanderError): boolean {
  return error.exitCode === 0 || error.code === "commander.help";
}

/** Commander prints and ends the process by itself. This collects both instead, while it reads the command. */
function catchOutput(program: Command, caught: Caught): void {
  const collect = (part: string) => {
    caught.text += part;
  };
  for (const command of [program, ...program.commands]) {
    command
      .configureOutput({
        writeOut: collect,
        // Only the help of `fmigration` alone comes here.
        writeErr: collect,
        outputError: () => {
          // Our own message comes from the outcome.
        },
      })
      .exitOverride((error) => {
        caught.stoppedAt = command;
        throw error;
      });
  }
}
