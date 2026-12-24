import { startWithLetter, toName } from "./to-name.js";

export const CLASS_END = "Functions";

/**
 * The class for the functions of a source file, such as `StudentRulesFunctions` for
 * `src/student.rules.ts`. The end keeps it apart from the types of .NET, such as `Path`, and from
 * the members of a controller, such as `User`.
 */
export function nameFunctionClass(file: string): string {
  const segments = file.split("/");
  const base = removeExtension(segments.at(-1) ?? "");
  // src/students/index.ts stands for its folder.
  const name = startWithLetter(toName(base === "index" ? (segments.at(-2) ?? base) : base), "File");
  return name.endsWith(CLASS_END) && name !== CLASS_END ? name : `${name}${CLASS_END}`;
}

function removeExtension(name: string): string {
  return name.replace(/\.[^.]+$/, "");
}
