import { relative, sep } from "node:path";
import type ts from "typescript";
import type { SourceLocation } from "../../models/index.js";

export function locate(file: ts.SourceFile, position: number, root: string): SourceLocation {
  const { line } = file.getLineAndCharacterOfPosition(position);
  return { file: relative(root, file.fileName).split(sep).join("/"), line: line + 1 };
}
