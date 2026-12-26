import type { CommanderError } from "commander";

// Commander gives these values only inside its message. The tests hold the exact form of it, so an update that
// changes the form makes them fail.

export function extractUnknownOption(error: CommanderError): string {
  const option = /^error: unknown option '(.*)'/s.exec(error.message)?.[1];
  if (option === undefined) throw error;
  return option;
}

export function findSuggestions(error: CommanderError): string[] {
  const names = /\n\(Did you mean (?:one of )?(.+)\?\)$/.exec(error.message)?.[1];
  return names?.split(", ") ?? [];
}
