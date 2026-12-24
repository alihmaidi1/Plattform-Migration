import type ts from "typescript";
import type { DiagnosticCode } from "../../models/index.js";

/** Something the engine cannot convert. The final report turns it into a `Diagnostic`. */
export interface Problem {
  code: DiagnosticCode;
  message: string;
  file: ts.SourceFile;
  position: number;
  /** The code behind the problem, when it stands in a function that this place needs. */
  cause?: { file: ts.SourceFile; position: number };
}

export function problemAt(node: ts.Node, code: DiagnosticCode, message: string): Problem {
  return { code, message, file: node.getSourceFile(), position: node.getStart() };
}

/** The same problem, at the code that needs the function in which it was found. */
export function requiredBy({ code, message, cause, ...place }: Problem, node: ts.Node): Problem {
  return { ...problemAt(node, code, message), cause: cause ?? place };
}
