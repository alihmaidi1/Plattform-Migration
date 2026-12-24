import type ts from "typescript";
import { isJavaScript } from "./is-javascript.js";
import type { SourceProject } from "./load-project.js";

/** False for JavaScript and for a file with a syntax error. */
export function canReadFile(file: ts.SourceFile, { program }: SourceProject): boolean {
  return !isJavaScript(file) && program.getSyntacticDiagnostics(file).length === 0;
}
