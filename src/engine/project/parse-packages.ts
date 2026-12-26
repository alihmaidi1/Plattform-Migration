import { type Result, failure, success } from "../../rules/shared/index.js";
import { reportBrokenJson, reportWrongEntry } from "./report-problems.js";

/** A package in two lists gets the version of the later one, as npm does it. */
const LISTS = ["peerDependencies", "devDependencies", "dependencies", "optionalDependencies"];

/** Gives the version of each package that the text of a package.json lists. */
export function parsePackages(
  text: string,
  packageFile: string,
): Result<ReadonlyMap<string, string>> {
  const data = parseJson(text, packageFile);
  if (!data.ok) return data;
  if (!isObject(data.value)) return failure(reportWrongEntry(packageFile, "the whole content"));

  const packages = new Map<string, string>();
  for (const list of LISTS) {
    const entries = data.value[list] ?? {};
    if (!isObject(entries)) return failure(reportWrongEntry(packageFile, list));
    for (const [name, version] of Object.entries(entries)) {
      if (typeof version !== "string") {
        return failure(reportWrongEntry(packageFile, `${list} > ${name}`));
      }
      packages.set(name, version);
    }
  }
  return success(packages);
}

function parseJson(text: string, packageFile: string): Result<unknown> {
  try {
    // Some editors on Windows put a byte order mark first. npm accepts it, but JSON.parse does not.
    return success(JSON.parse(text.replace(/^\ufeff/, "")));
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    // Node.js does not give the line for every mistake.
    const line = /\(line (\d+) column \d+\)/.exec(error.message)?.[1];
    return failure(reportBrokenJson(packageFile, line));
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
