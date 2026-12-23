import type ts from "typescript";
import type { DiagnosticCode } from "../../models/index.js";

/** Something the engine cannot convert. The final report turns it into a `Diagnostic`. */
export interface Problem {
  code: DiagnosticCode;
  message: string;
  file: ts.SourceFile;
  position: number;
}

export function problemAt(node: ts.Node, code: DiagnosticCode, message: string): Problem {
  return { code, message, file: node.getSourceFile(), position: node.getStart() };
}
