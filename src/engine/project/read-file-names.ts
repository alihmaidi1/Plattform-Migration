import { readdirSync, statSync } from "node:fs";
import { type Result, failure, success } from "../../rules/shared/index.js";
import { NO_PERMISSION, hasCode, isDiskError } from "./disk-errors.js";
import {
  reportDiskError,
  reportFileGiven,
  reportFolderNotFound,
  reportNoPermission,
} from "./report-problems.js";

export function readFileNames(folder: string): Result<string[]> {
  try {
    const found = statSync(folder, { throwIfNoEntry: false });
    if (found === undefined) return failure(reportFolderNotFound(folder));
    if (!found.isDirectory()) return failure(reportFileGiven(folder));
    return success(readdirSync(folder));
  } catch (error) {
    if (hasCode(error, NO_PERMISSION)) return failure(reportNoPermission("folder", folder));
    if (isDiskError(error)) return failure(reportDiskError("folder", folder, error));
    throw error;
  }
}
