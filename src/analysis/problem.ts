import type ts from "typescript";
import type { DiagnosticCode } from "../models/diagnostic.js";

/** Something the engine cannot convert, with the node that shows it. */
export interface Problem {
  code: DiagnosticCode;
  message: string;
  node: ts.Node;
}

export type Result<T> = { ok: true; value: T } | { ok: false; problem: Problem };

export function unsupported(
  code: DiagnosticCode,
  message: string,
  node: ts.Node,
): { ok: false; problem: Problem } {
  return { ok: false, problem: { code, message, node } };
}
