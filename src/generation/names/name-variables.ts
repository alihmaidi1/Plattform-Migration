import type { Input, NamedValue } from "../../models/index.js";
import { findFreeName } from "./find-free-name.js";
import { removeNumber, startWithLetter, toName } from "./to-name.js";

/** A parameter or variable of a C# method. */
export interface Variable {
  value: Input | NamedValue;
  /** The C# name, without the `@` that a keyword needs in code. */
  name: string;
}

/** ASP.NET Core gives these route values a meaning of its own. */
const TAKEN_BY_ROUTING = ["action", "area", "controller", "handler", "page"];

/**
 * Gives each value its own name, such as `studentId` for `student-id`. The names in `reserved` are
 * in lower case.
 */
export function nameVariables(
  values: readonly (Input | NamedValue)[],
  reserved: readonly string[] = [],
): Variable[] {
  // Route values ignore case, so names that differ only in case are the same.
  const taken = new Set(reserved);
  return values.map((value) => {
    const isFromPath = value.kind === "input" && value.from === "path";
    const start = startSmall(startWithLetter(toName(findSourceName(value)), "value"));
    const name = findFreeName(start, (free) => {
      const key = free.toLowerCase();
      return taken.has(key) || (isFromPath && TAKEN_BY_ROUTING.includes(key));
    });
    taken.add(name.toLowerCase());
    return { value, name };
  });
}

/** The second `error` of a function is called `error#2` in the model. */
function findSourceName({ kind, name }: Input | NamedValue): string {
  return kind === "named" ? removeNumber(name) : name;
}

/** `StudentId` becomes `studentId`, and `ID` becomes `id`. */
function startSmall(name: string): string {
  if (!/[a-z]/.test(name)) return name.toLowerCase();
  return name.charAt(0).toLowerCase() + name.slice(1);
}
