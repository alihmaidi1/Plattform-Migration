import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";
import { listSourceFiles } from "./list-source-files.js";
import { loadManifest } from "./load-manifest.js";
import { loadPathAliases } from "./load-path-aliases.js";
import { addFileToError } from "./add-file-to-error.js";

export interface SourceProject {
  root: string;
  program: ts.Program;
  checker: ts.TypeChecker;
  /** The project's own files, in a fixed order. */
  files: readonly ts.SourceFile[];
  /** The package.json, which is missing in a folder that is not a package. */
  manifest: ts.SourceFile | undefined;
}

const COMPILER_OPTIONS: ts.CompilerOptions = {
  noEmit: true,
  // JavaScript is parsed only to report where it uses Express or loads the app.
  allowJs: true,
  // Symbols are enough to find routes, so the standard library is not loaded.
  noLib: true,
  types: [],
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  // Finds "./app" and "./app.js" alike, whatever module system the project uses.
  moduleResolution: ts.ModuleResolutionKind.Bundler,
};

/** Parses the project without writing to it. Throws when the folder cannot be read. */
export function loadProject(folder: string): SourceProject {
  const root = resolve(folder);
  const paths = listSourceFiles(root);
  const options = { ...COMPILER_OPTIONS, ...loadPathAliases(root) };
  const program = ts.createProgram(paths, options, createHost(options));
  const files = paths.map((path) => getFile(program, path));
  return {
    root,
    program,
    checker: program.getTypeChecker(),
    files,
    manifest: loadManifest(root),
  };
}

/** The usual host of the compiler, with the name of the file in every parser failure. */
function createHost(options: ts.CompilerOptions): ts.CompilerHost {
  const host = ts.createCompilerHost(options);
  return {
    ...host,
    getSourceFile: (path, ...rest) => addFileToError(path, () => host.getSourceFile(path, ...rest)),
  };
}

function getFile(program: ts.Program, path: string): ts.SourceFile {
  const file = program.getSourceFile(path);
  if (!file) {
    // The compiler hides why it could not read the file. This throws the error of the disk.
    readFileSync(path);
    throw new Error(`Cannot read source file ${path}`);
  }
  return file;
}
