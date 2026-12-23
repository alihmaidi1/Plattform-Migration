import { lstatSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import type { GeneratedFile } from "../../models/index.js";
import { StopError } from "../errors/index.js";

/** Stops when a file of the user stands where one of the new files would go. */
export function checkConflicts(output: string, files: readonly GeneratedFile[]): void {
  const conflicts = files.filter(({ path }) => isBlocked(output, path));
  if (conflicts.length === 0) return;
  const list = conflicts.map(({ path }) => `\n  ${path}`).join("");
  throw new StopError(
    `Nothing was written, because these files already exist in ${output} or their folder is a file:${list}`,
  );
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
