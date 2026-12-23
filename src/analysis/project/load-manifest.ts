import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

/** The package.json in the root of the project, parsed so that a problem can name its line. */
export function loadManifest(root: string): ts.SourceFile | undefined {
  const path = join(root, "package.json");
  if (!existsSync(path)) return undefined;
  const text = readFileSync(path, "utf8");
  return ts.createSourceFile(path, text, ts.ScriptTarget.ES2022, true, ts.ScriptKind.JSON);
}
