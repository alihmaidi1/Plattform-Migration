import { type Problem, type Result, failure, success } from "../shared/index.js";

/** `packages` holds the version of each package that `packageFile` lists. */
export function readExpressVersion(
  packages: ReadonlyMap<string, string>,
  packageFile: string,
): Result<string> {
  const version = packages.get("express");
  return version === undefined ? failure(reportNoExpress(packageFile)) : success(version);
}

function reportNoExpress(packageFile: string): Problem {
  return {
    what: "this is not an Express project, because its package.json does not list express.",
    values: [packageFile],
    next: "If the Express project is in a folder further inside, give that folder.",
  };
}
