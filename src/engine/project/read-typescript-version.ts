import { type Result, failure, success } from "../../rules/shared/index.js";
import type { Project } from "./read-project.js";
import { reportNoTypeScript } from "./report-problems.js";

/** The version is `undefined` when only tsconfig.json shows the language, as in a package of a monorepo. */
export function readTypeScriptVersion(project: Project): Result<string | undefined> {
  const version = project.packages.get("typescript");
  const isTypeScript = version !== undefined || project.fileNames.includes("tsconfig.json");
  return isTypeScript ? success(version) : failure(reportNoTypeScript(project.folder));
}
