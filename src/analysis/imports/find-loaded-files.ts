import type ts from "typescript";
import { findModuleFile, type SourceProject } from "../project/index.js";
import { findImports } from "./find-imports.js";
import { hasComputedImport } from "./has-computed-import.js";

const DECLARATION_END = /\.d\.([cm]?)ts$/;

/** What each file loads itself, for whoever asks about many files. `any` stands for every file. */
export type KnownImports = Map<ts.SourceFile, readonly ts.SourceFile[] | "any">;

/** The project's files that may run because a file loads them, directly or through other files. */
export function findLoadedFiles(
  start: ts.SourceFile,
  project: SourceProject,
  known: KnownImports = new Map(),
): ReadonlySet<ts.SourceFile> {
  const loaded = new Set([start]);
  // The loop also visits the files that are added while it runs.
  for (const file of loaded) {
    const imports = known.get(file) ?? findImportedFiles(file, project);
    known.set(file, imports);
    if (imports === "any") return new Set(project.files);
    for (const imported of imports) loaded.add(imported);
  }
  return loaded;
}

function findImportedFiles(file: ts.SourceFile, project: SourceProject): ts.SourceFile[] | "any" {
  // A name such as "./plugins/" + name may be any file.
  if (hasComputedImport(file)) return "any";
  const paths = findImports(file).map((specifier) =>
    // The compiler prefers "secure.d.ts", but "secure.js" is the file that runs.
    findModuleFile(specifier, project)?.fileName.replace(DECLARATION_END, ".$1js"),
  );
  return project.files.filter(({ fileName }) => paths.includes(fileName));
}
