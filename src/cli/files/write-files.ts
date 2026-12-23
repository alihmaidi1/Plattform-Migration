import { closeSync, mkdirSync, openSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { GeneratedFile } from "../../models/index.js";
import { explainDiskError, NOTHING_WRITTEN, stopOnDiskError } from "../errors/index.js";
import { checkConflicts } from "./check-conflicts.js";

/** Writes all files, or none when one of them already exists or cannot be written. */
export function writeFiles(output: string, files: readonly GeneratedFile[]): void {
  stopOnDiskError(NOTHING_WRITTEN, () => {
    checkConflicts(output, files);
  });
  const created: string[] = [];
  try {
    for (const { path, content } of files) {
      const target = join(output, path);
      const file = createFile(target);
      created.push(target);
      fillFile(file, content);
    }
  } catch (error) {
    // Files that stay would stop the next run. Empty folders do not.
    removeFiles(created);
    throw explainDiskError("Writing failed, so the files written until then were removed.", error);
  }
}

function createFile(path: string): number {
  mkdirSync(dirname(path), { recursive: true });
  // "wx" fails instead of overwriting a file that appeared after the check.
  return openSync(path, "wx");
}

function fillFile(file: number, content: string): void {
  try {
    writeFileSync(file, content);
  } finally {
    closeSync(file);
  }
}

function removeFiles(paths: readonly string[]): void {
  for (const path of paths) {
    stopOnDiskError(`Writing failed, and files written until then are still there: ${path}`, () => {
      rmSync(path, { force: true });
    });
  }
}
