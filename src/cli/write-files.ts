import {
  closeSync,
  lstatSync,
  mkdirSync,
  openSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import type { GeneratedFile } from "../models/index.js";
import { NOTHING_WRITTEN, StopError } from "./stop-error.js";
import { explainDiskError, stopOnDiskError } from "./stop-on-disk-error.js";

/** Writes all files, or none when one of them already exists or cannot be written. */
export function writeFiles(output: string, files: readonly GeneratedFile[]): void {
  stopOnDiskError(NOTHING_WRITTEN, () => {
    stopOnConflicts(output, files);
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

function stopOnConflicts(output: string, files: readonly GeneratedFile[]): void {
  const conflicts = files.filter(({ path }) => isBlocked(output, path));
  if (conflicts.length === 0) return;
  const list = conflicts.map(({ path }) => `\n  ${path}`).join("");
  throw new StopError(
    `Nothing was written, because these files already exist in ${output} or their folder is a file:${list}`,
  );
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

/** True when the file exists, or when its folder cannot be created because a file has that name. */
function isBlocked(output: string, path: string): boolean {
  const target = join(output, path);
  const folder = dirname(target);
  const isFolderTaken =
    exists(folder) && !statSync(folder, { throwIfNoEntry: false })?.isDirectory();
  return isFolderTaken || exists(target);
}

/** Also true for a link whose target is missing, which existsSync does not see. */
function exists(path: string): boolean {
  return lstatSync(path, { throwIfNoEntry: false }) !== undefined;
}
