import type { Input } from "../../models/index.js";
import { findFreeName } from "./find-free-name.js";
import { startWithLetter, toName } from "./to-name.js";

export interface NamedInput {
  input: Input;
  /** The C# name, without the `@` that a keyword needs in code. */
  name: string;
}

/** ASP.NET Core gives these route values a meaning of its own. */
const TAKEN_BY_ROUTING = ["action", "area", "controller", "handler", "page"];

/** Gives each value of the request its own name, such as `studentId` for `student-id`. */
export function nameInputs(inputs: readonly Input[]): NamedInput[] {
  // Route values ignore case, so names that differ only in case are the same.
  const taken = new Set(TAKEN_BY_ROUTING);
  return inputs.map((input) => {
    const start = startSmall(startWithLetter(toName(input.name), "value"));
    const name = findFreeName(start, (free) => taken.has(free.toLowerCase()));
    taken.add(name.toLowerCase());
    return { input, name };
  });
}

/** `StudentId` becomes `studentId`, and `ID` becomes `id`. */
function startSmall(name: string): string {
  if (!/[a-z]/.test(name)) return name.toLowerCase();
  return name.charAt(0).toLowerCase() + name.slice(1);
}
