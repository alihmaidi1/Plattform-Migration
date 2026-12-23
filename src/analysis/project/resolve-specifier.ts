import ts from "typescript";

export function resolveSpecifier(
  specifier: ts.StringLiteralLike,
  program: ts.Program,
  host: ts.ModuleResolutionHost = ts.sys,
): ts.ResolvedModuleFull | undefined {
  // The checker does not follow a call to require() in a TypeScript file.
  return ts.resolveModuleName(
    specifier.text,
    specifier.getSourceFile().fileName,
    program.getCompilerOptions(),
    host,
  ).resolvedModule;
}
