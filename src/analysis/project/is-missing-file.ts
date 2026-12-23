import ts from "typescript";
import type { SourceProject } from "./load-project.js";
import { resolveSpecifier } from "./resolve-specifier.js";

/** True when a specifier names a file of the project, not a package, and that file does not exist. */
export function isMissingFile(
  specifier: ts.StringLiteralLike,
  { program }: SourceProject,
): boolean {
  const { text } = specifier;
  const { paths = {} } = program.getCompilerOptions();
  const namesFile = ts.isExternalModuleNameRelative(text) || matchesAlias(text, Object.keys(paths));
  return namesFile && !resolveSpecifier(specifier, program, ANY_FILE_HOST);
}

/** Also finds files that are not code: for "./logo.svg", the compiler looks for "logo.svg.ts". */
const ANY_FILE_HOST: ts.ModuleResolutionHost = {
  ...ts.sys,
  fileExists: (path) =>
    ts.sys.fileExists(path) || ts.sys.fileExists(path.replace(/\.(?:d\.ts|tsx?)$/, "")),
};

function matchesAlias(text: string, aliases: readonly string[]): boolean {
  return aliases.some((alias) => {
    // This alias also matches every package, and a package may not be installed.
    if (alias === "*") return false;
    const [start = "", end] = alias.split("*");
    return end === undefined ? text === alias : text.startsWith(start) && text.endsWith(end);
  });
}
