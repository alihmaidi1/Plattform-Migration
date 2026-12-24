import type { FunctionModel } from "../../models/index.js";
import { findFreeName } from "./find-free-name.js";
import { CLASS_END } from "./name-function-class.js";
import { startWithLetter, toName } from "./to-name.js";

/** Every C# class already has methods with these names, except for `Main`. */
const TAKEN = [
  "Equals",
  "Finalize",
  "GetHashCode",
  "GetType",
  // C# would take it for the start of the program.
  "Main",
  "MemberwiseClone",
  "ReferenceEquals",
  "ToString",
];

/** Gives each function of a class its own method name, such as `IsKnown` for `isKnown`. */
export function nameFunctions(
  className: string,
  functions: readonly FunctionModel[],
): { called: FunctionModel; method: string }[] {
  // C# does not allow a method with the name of its class, and one with the name of another class
  // would hide it.
  const taken = new Set([...TAKEN, className]);
  return functions.map((called) => {
    const start = startWithLetter(toName(called.name), "Function");
    const method = findFreeName(start, (name) => taken.has(name) || name.endsWith(CLASS_END));
    taken.add(method);
    return { called, method };
  });
}
