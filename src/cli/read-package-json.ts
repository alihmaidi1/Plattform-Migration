import { readFileSync } from "node:fs";

// The relative path is the same from src/cli/ and from dist/cli/.
const PACKAGE_JSON = new URL("../../package.json", import.meta.url);

interface PackageJson {
  version: string;
  description: string;
}

/** The package.json of the tool itself. */
export function readPackageJson(): PackageJson {
  const data: unknown = JSON.parse(readFileSync(PACKAGE_JSON, "utf8"));
  if (!isPackageJson(data)) throw new Error("The package.json of the tool is not complete.");
  return data;
}

function isPackageJson(data: unknown): data is PackageJson {
  return (
    typeof data === "object" &&
    data !== null &&
    "version" in data &&
    typeof data.version === "string" &&
    "description" in data &&
    typeof data.description === "string"
  );
}
