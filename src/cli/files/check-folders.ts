import { existsSync, statSync } from "node:fs";
import { StopError } from "../errors/index.js";
import { checkSeparate } from "./check-separate.js";

/** Stops before anything is read when the source is not a folder or the output would touch it. */
export function checkFolders(source: string, output: string): void {
  if (!isFolder(source)) throw new StopError(`The source folder does not exist: ${source}`);
  if (existsSync(output) && !isFolder(output)) {
    throw new StopError(`The output is a file, not a folder: ${output}`);
  }
  checkSeparate(source, output);
}

function isFolder(path: string): boolean {
  return statSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false;
}
