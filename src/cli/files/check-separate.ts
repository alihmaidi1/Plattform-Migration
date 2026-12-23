import { existsSync, realpathSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { StopError } from "../errors/index.js";

/** The source is read only, so neither folder may contain the other. */
export function checkSeparate(source: string, output: string): void {
  const realSource = findRealPath(source);
  const realOutput = findRealPath(output);
  if (contains(realSource, realOutput) || contains(realOutput, realSource)) {
    throw new StopError(
      `The output folder and the source folder must not contain each other: ${output}`,
    );
  }
}

/** Follows links, also for a path whose last parts do not exist yet. */
function findRealPath(path: string): string {
  const absolute = resolve(path);
  if (existsSync(absolute)) return realpathSync.native(absolute);
  const parent = dirname(absolute);
  return parent === absolute ? absolute : join(findRealPath(parent), basename(absolute));
}

function contains(folder: string, path: string): boolean {
  const steps = relative(folder, path);
  return steps !== ".." && !/^\.\.[\\/]/.test(steps) && !isAbsolute(steps);
}
