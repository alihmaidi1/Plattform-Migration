import { startWithLetter, toName } from "./to-name.js";

export const CLASS_END = "Functions";
const DATA_END = "Data";

/**
 * The class for the functions of a source file, such as `StudentRulesFunctions` for
 * `src/student.rules.ts`. The end keeps it apart from the types of .NET, such as `Path`, and from
 * the members of a controller, such as `User`.
 */
export function nameFunctionClass(file: string): string {
  return nameFile(file, CLASS_END);
}

/** The class for the lists of a source file, such as `StudentsData` for `src/data/students.ts`. */
export function nameDataClass(file: string): string {
  return nameFile(file, DATA_END);
}

function nameFile(file: string, end: string): string {
  const segments = file.split("/");
  const base = removeExtension(segments.at(-1) ?? "");
  // src/students/index.ts stands for its folder.
  const name = startWithLetter(toName(base === "index" ? (segments.at(-2) ?? base) : base), "File");
  return name.endsWith(end) && name !== end ? name : `${name}${end}`;
}

function removeExtension(name: string): string {
  return name.replace(/\.[^.]+$/, "");
}
