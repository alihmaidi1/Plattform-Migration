import type { Command, CommanderError } from "commander";
import type { Problem } from "../engine/index.js";
import { extractUnknownOption, findSuggestions } from "./read-commander-message.js";

/** Puts what Commander found into our own words. `command` is the one that Commander was reading. */
export function reportWrongCommand(error: CommanderError, command: Command): Problem {
  switch (error.code) {
    case "commander.unknownCommand":
      return reportUnknownCommand(command, error);
    case "commander.unknownOption":
      return reportUnknownOption(command, extractUnknownOption(error), findSuggestions(error));
    case "commander.missingArgument":
    case "commander.invalidArgument":
      return reportMissingFolder(command);
    case "commander.excessArguments":
      return reportExtraFolders(command);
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
  const suggested = program.commands.find((command) => command.name() === suggestion);
  const example =
    suggestions.length === 1 && suggested ? writeExample(suggested) : "fmigration --help";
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
  const [needs, advice] = takesTwoFolders(command)
    ? ["two folders", "Write the project first, and then the folder for the new one:"]
    : ["a folder", "Write it after the command:"];
  return {
    what: `"${command.name()}" needs ${needs}.`,
    values: [],
    next: addExample(advice, writeExample(command)),
  };
}

function reportExtraFolders(command: Command): Problem {
  const count = takesTwoFolders(command) ? "two folders" : "one folder";
  const example = writeExample(command, '"./my shop"');
  return {
    what: `"${command.name()}" takes ${count}, but got ${String(command.args.length)}.`,
    values: command.args,
    next: `If one path has a space in it, put it in quotes:\n  ${example}`,
  };
}

function listCommands(program: Command): string {
  return `The commands are: ${program.commands.map((command) => command.name()).join(", ")}.`;
}

function askAbout(suggestions: readonly string[]): string {
  return `Did you mean ${suggestions.map((name) => `"${name}"`).join(" or ")}?`;
}

function addExample(advice: string, example: string): string {
  return `${advice}\n\n  ${example}`;
}

function startExample(command: Command): string {
  return command.parent === null ? "fmigration" : writeExample(command);
}

function writeExample(command: Command, folder = "./shop"): string {
  const output = takesTwoFolders(command) ? " ./shop-net" : "";
  return `fmigration ${command.name()} ${folder}${output}`;
}

/** Only `convert` does. The second folder is for the new project. */
function takesTwoFolders(command: Command): boolean {
  return command.registeredArguments.length === 2;
}
