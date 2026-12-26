import { readFileSync } from "node:fs";

interface Package {
  version: string;
  oldestNode: string;
}

// The same distance from src/cli/ and from the built dist/cli/.
const PACKAGE_FILE = new URL("../../package.json", import.meta.url);

/** package.json is the only home of the version and of the oldest Node.js. */
export function loadPackage(): Package {
  const data: unknown = JSON.parse(readFileSync(PACKAGE_FILE, "utf8"));
  if (!hasVersions(data)) throw new Error("package.json of fmigration has no version or engines");
  const oldestNode = /^>=(\d+\.\d+\.\d+)$/.exec(data.engines.node)?.[1];
  if (oldestNode === undefined) throw new Error("engines.node of fmigration is not like >=1.2.3");
  return { version: data.version, oldestNode };
}

function hasVersions(data: unknown): data is { version: string; engines: { node: string } } {
  return (
    isObject(data) &&
    typeof data["version"] === "string" &&
    isObject(data["engines"]) &&
    typeof data["engines"]["node"] === "string"
  );
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
