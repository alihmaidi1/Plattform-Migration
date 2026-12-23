import type ts from "typescript";
import type { SourceProject } from "./load-project.js";
import { resolveSpecifier } from "./resolve-specifier.js";

/** The file that a specifier such as "./app" names, when the program contains it. */
export function findModuleFile(
  specifier: ts.StringLiteralLike,
  { program }: SourceProject,
): ts.SourceFile | undefined {
  const resolved = resolveSpecifier(specifier, program);
  return resolved && program.getSourceFile(resolved.resolvedFileName);
}

/** The symbol of that file. A file without imports and exports has none. */
export function findModule(
  specifier: ts.StringLiteralLike,
  project: SourceProject,
): ts.Symbol | undefined {
  const file = findModuleFile(specifier, project);
  return file && project.checker.getSymbolAtLocation(file);
}
