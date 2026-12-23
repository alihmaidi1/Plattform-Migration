import { readdirSync } from "node:fs";
import { join } from "node:path";

const SOURCE_FILE = /\.(?:[cm]?[jt]s|[jt]sx)$/;
const DECLARATION_FILE = /\.d\.(?:.+\.)?[cm]?ts$/;

/** The paths of the project's own source files, in the same order on every computer. */
export function listSourceFiles(folder: string): string[] {
  const entries = readdirSync(folder, { withFileTypes: true });
  // Not localeCompare: its order depends on the computer.
  entries.sort((a, b) => (a.name < b.name ? -1 : 1));
  return entries.flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return isSourceFolder(entry.name) ? listSourceFiles(path) : [];
    return entry.isFile() && isSourceFile(entry.name) ? [path] : [];
  });
}

function isSourceFolder(name: string): boolean {
  return name !== "node_modules" && !name.startsWith(".");
}

function isSourceFile(name: string): boolean {
  return SOURCE_FILE.test(name) && !DECLARATION_FILE.test(name);
}
