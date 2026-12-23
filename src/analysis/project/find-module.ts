import ts from "typescript";
import type { SourceProject } from "./load-project.js";

/** The module that a specifier such as "./app" names, when the program contains its file. */
export function findModule(
  specifier: ts.Expression,
  { program, checker }: SourceProject,
): ts.Symbol | undefined {
  if (!ts.isStringLiteralLike(specifier)) return;
  // The checker does not follow a call to require() in a TypeScript file.
  const { resolvedModule } = ts.resolveModuleName(
    specifier.text,
    specifier.getSourceFile().fileName,
    program.getCompilerOptions(),
    ts.sys,
  );
  const file = resolvedModule && program.getSourceFile(resolvedModule.resolvedFileName);
  return file && checker.getSymbolAtLocation(file);
}
