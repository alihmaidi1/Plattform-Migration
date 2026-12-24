import type { FunctionModel } from "../../models/index.js";
import { findFreeName } from "./find-free-name.js";
import { CLASS_END } from "./name-source-class.js";
import { OBJECT_MEMBERS } from "./object-members.js";
import { removeNumber, startWithLetter, toName } from "./to-name.js";

/** The classes of `Support/` that the functions call by their name. A method would hide them. */
const SUPPORT_CLASSES = ["Answers", "JsonNumbers", "JsonValues"];

/** Gives each function of a class its own method name, such as `IsKnown` for `isKnown`. */
export function nameFunctions(
  className: string,
  functions: readonly FunctionModel[],
  dataClasses: readonly string[],
): { called: FunctionModel; method: string }[] {
  // C# would take `Main` for the start of the program. It does not allow a method with the name of
  // its class, and one with the name of another class would hide it.
  const taken = new Set([...OBJECT_MEMBERS, "Main", ...SUPPORT_CLASSES, className, ...dataClasses]);
  return functions.map((called) => {
    const start = startWithLetter(toName(removeNumber(called.name)), "Function");
    const method = findFreeName(start, (name) => taken.has(name) || name.endsWith(CLASS_END));
    taken.add(method);
    return { called, method };
  });
}
