import { join } from "node:path";
import { type Result, success } from "../../rules/shared/index.js";
import { readFileNames } from "./read-file-names.js";
import { readPackages } from "./read-packages.js";

export interface Project {
  folder: string;
  /** What stands directly in the folder. */
  fileNames: readonly string[];
  packageFile: string;
  /** The version of each package that package.json lists. */
  packages: ReadonlyMap<string, string>;
}

export function readProject(folder: string): Result<Project> {
  const fileNames = readFileNames(folder);
  if (!fileNames.ok) return fileNames;

  const packageFile = join(folder, "package.json");
  const packages = readPackages(folder, packageFile);
  if (!packages.ok) return packages;

  return success({ folder, fileNames: fileNames.value, packageFile, packages: packages.value });
}
