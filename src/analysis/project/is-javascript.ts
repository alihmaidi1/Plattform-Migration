import type ts from "typescript";

const JAVASCRIPT_FILE = /\.[cm]?jsx?$/;

export function isJavaScript(file: ts.SourceFile): boolean {
  return JAVASCRIPT_FILE.test(file.fileName);
}
