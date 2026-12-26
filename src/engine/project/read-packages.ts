import { readFileSync } from "node:fs";
import { type Result, failure, success } from "../../rules/shared/index.js";
import { parsePackages } from "./parse-packages.js";
import { NO_PERMISSION, hasCode, isDiskError } from "./disk-errors.js";
import { reportDiskError, reportNoPackage, reportNoPermission } from "./report-problems.js";

export function readPackages(
  folder: string,
  packageFile: string,
): Result<ReadonlyMap<string, string>> {
  const text = readText(folder, packageFile);
  if (!text.ok) return text;
  return parsePackages(text.value, packageFile);
}

function readText(folder: string, packageFile: string): Result<string> {
  try {
    return success(readFileSync(packageFile, "utf8"));
  } catch (error) {
    // EISDIR: a folder has the name package.json.
    if (hasCode(error, ["ENOENT", "EISDIR"])) return failure(reportNoPackage(folder));
    if (hasCode(error, NO_PERMISSION)) return failure(reportNoPermission("file", packageFile));
    if (isDiskError(error)) return failure(reportDiskError("file", packageFile, error));
    throw error;
  }
}
