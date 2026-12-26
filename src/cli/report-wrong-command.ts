import type { Command, CommanderError } from "commander";
import type { Problem } from "./outcome.js";
import { extractUnknownOption, findSuggestions } from "./read-commander-message.js";

export const NO_COMMANDS_YET = "This version has no commands yet.";

/** Puts what Commander found into our own words. `command` is the one that Commander was reading. */
export function reportWrongCommand(error: CommanderError, command: Command): Problem {
  switch (error.code) {
    case "commander.unknownCommand":
      return reportUnknownCommand(command, error);
    case "commander.unknownOption":
      return reportUnknownOption(command, extractUnknownOption(error), findSuggestions(error));
    case "commander.missingArgument":
      return reportMissingFolder(command);
    case "commander.excessArguments":
      // Without a parent it is the tool itself. Commander reports `fmigration scna` like this only while no
      // command exists, so plan 4 removes this case.
      return command.parent === null
        ? reportUnknownCommand(command, error)
        : reportExtraFolders(command);
    default:
      throw error;
  }
}

function reportUnknownCommand(program: Command, error: CommanderError): Problem {
  const [name] = program.args;
  if (name === undefined) throw error;
  const suggestions = findSuggestions(error);
  const [suggestion] = suggestions;
  const what = `unknown command "${name}".`;
  if (suggestion === undefined) {
    return { what, values: [], next: addExample(listCommands(program), "fmigration --help") };
  }
  const example = suggestions.length === 1 ? writeExample(suggestion) : "fmigration --help";
  return { what, values: [], next: addExample(askAbout(suggestions), example) };
}

function reportUnknownOption(
  command: Command,
  option: string,
  suggestions: readonly string[],
): Problem {
  const [suggestion] = suggestions;
  const what = `unknown option "${option}".`;
  if (suggestions.length === 1 && suggestion !== undefined) {
    const example = `${startExample(command)} ${suggestion}`;
    return { what, values: [], next: addExample(askAbout(suggestions), example) };
  }
  const advice = suggestion === undefined ? "The help lists every option:" : askAbout(suggestions);
  return { what, values: [], next: addExample(advice, `${startExample(command)} --help`) };
}

function reportMissingFolder(command: Command): Problem {
  return {
    what: `"${command.name()}" needs a folder.`,
    values: [],
    next: addExample("Write it after the command:", writeExample(command.name())),
  };
}

function reportExtraFolders(command: Command): Problem {
  return {
    what: `"${command.name()}" takes one folder, but got ${String(command.args.length)}.`,
    values: command.args,
    next: `If one path has a space in it, put it in quotes:\n  fmigration ${command.name()} "./my shop"`,
  };
}

function listCommands(program: Command): string {
  const names = program.commands.map((command) => command.name());
  return names.length === 0 ? NO_COMMANDS_YET : `The commands are: ${names.join(", ")}.`;
}

function askAbout(suggestions: readonly string[]): string {
  return `Did you mean ${suggestions.map((name) => `"${name}"`).join(" or ")}?`;
}

function addExample(advice: string, example: string): string {
  return `${advice}\n\n  ${example}`;
}

function startExample(command: Command): string {
  return command.parent === null ? "fmigration" : writeExample(command.name());
}

/** One folder is right for every command but `convert`, which takes two. It also needs its own `reportExtraFolders`. */
function writeExample(commandName: string): string {
  return `fmigration ${commandName} ./shop`;
}
