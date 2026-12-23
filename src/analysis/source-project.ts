import { readdirSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import ts from "typescript";
import type { SourceLocation } from "../models/source-location.js";

const SOURCE_FILE = /\.(?:[cm]?[jt]s|[jt]sx)$/;
const DECLARATION_FILE = /\.d\.(?:.+\.)?[cm]?ts$/;

export interface SourceProject {
  root: string;
  program: ts.Program;
  /** The project's own files, in a fixed order. */
  files: readonly ts.SourceFile[];
}

/** Parses the project without writing to it. Throws when the folder cannot be read. */
export function loadSourceProject(folder: string): SourceProject {
  const root = resolve(folder);
  const paths = listSourceFiles(root);
  const program = ts.createProgram(paths, {
    noEmit: true,
    // JavaScript is parsed only to report where it uses Express.
    allowJs: true,
    // Symbols are enough to find routes, so the standard library is not loaded.
    noLib: true,
    types: [],
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    // Finds "./app" and "./app.js" alike, whatever module system the project uses.
    moduleResolution: ts.ModuleResolutionKind.Bundler,
  });
  const files = paths.map((path) => {
    const file = program.getSourceFile(path);
    if (!file) throw new Error(`Cannot read source file ${path}`);
    return file;
  });
  return { root, program, files };
}

function listSourceFiles(folder: string): string[] {
  const entries = readdirSync(folder, { withFileTypes: true });
  // Not localeCompare: the order must be the same on every computer.
  entries.sort((a, b) => (a.name < b.name ? -1 : 1));
  return entries.flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) {
      return entry.name === "node_modules" || entry.name.startsWith(".")
        ? []
        : listSourceFiles(path);
    }
    const isSource = SOURCE_FILE.test(entry.name) && !DECLARATION_FILE.test(entry.name);
    return entry.isFile() && isSource ? [path] : [];
  });
}

export function isJavaScript(file: ts.SourceFile): boolean {
  return /\.[cm]?jsx?$/.test(file.fileName);
}

export function locate(node: ts.Node, root: string): SourceLocation {
  const file = node.getSourceFile();
  return locatePosition(file, node.getStart(file), root);
}

export function locatePosition(
  file: ts.SourceFile,
  position: number,
  root: string,
): SourceLocation {
  const { line } = file.getLineAndCharacterOfPosition(position);
  return { file: relative(root, file.fileName).split(sep).join("/"), line: line + 1 };
}
