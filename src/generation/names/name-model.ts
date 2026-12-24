import type { ListModel } from "../../models/index.js";
import { findFreeName } from "./find-free-name.js";
import { CLASS_END } from "./name-source-class.js";
import { OBJECT_MEMBERS } from "./object-members.js";
import { startWithLetter, toName } from "./to-name.js";

/** The folders of the project, and the classes of `Support/` that the code calls. In lower case. */
const TAKEN = [
  "controllers",
  "data",
  "functions",
  "models",
  // C# would not tell these from the start of the program and from the names of .NET.
  "httprequest",
  "iactionresult",
  "microsoft",
  "nocontentresult",
  "program",
  "support",
  "system",
  "answers",
  "jsonnumbers",
  "jsonvalues",
  "listvalues",
  "middleware",
  "numbervalues",
  "oneatatime",
  "optionalvalues",
  "queryvalues",
];

/** The class of one item of a list, such as `Student`. The names in `taken` are in lower case. */
export function nameModel(
  { name, itemName }: Pick<ListModel, "name" | "itemName">,
  taken: ReadonlySet<string>,
): string {
  const start = startWithLetter(toName(itemName ?? findSingular(name)), "Item");
  return findFreeName(start, (free) => {
    const key = free.toLowerCase();
    return TAKEN.includes(key) || taken.has(key) || free.endsWith(CLASS_END);
  });
}

/** `student` for `students`, and `studentListItem` for a name that is not a plural. */
function findSingular(name: string): string {
  if (/[^aeiou]ies$/i.test(name)) return name.replace(/ies$/i, "y");
  if (/(?:ss|sh|ch|x)es$/i.test(name)) return name.slice(0, -2);
  return /[^s]s$/i.test(name) ? name.slice(0, -1) : `${name}Item`;
}

/** The properties or lists of a class, each with a name of its own, such as `Name` for `name`. */
export function nameMembers(className: string, names: readonly string[]): Map<string, string> {
  const taken = new Set([...OBJECT_MEMBERS, className]);
  return new Map(
    names.map((name) => {
      const member = findFreeName(startWithLetter(toName(name), "Field"), (free) =>
        taken.has(free),
      );
      taken.add(member);
      return [name, member];
    }),
  );
}
