import type { Diagnostic, RouteModel } from "../models/index.js";
import type { Problem } from "./problems/index.js";
import { locate } from "./project/index.js";
import type { FoundRoute } from "./routes/index.js";

export interface ProjectAnalysis {
  routes: RouteModel[];
  diagnostics: Diagnostic[];
}

/** Replaces compiler nodes with file and line, so that the result is plain data. */
export function buildReport(
  routes: readonly FoundRoute[],
  problems: readonly Problem[],
  root: string,
): ProjectAnalysis {
  return {
    routes: routes.map(({ route, call }) => ({
      ...route,
      source: locate(call.getSourceFile(), call.getStart(), root),
    })),
    diagnostics: problems
      .map(({ code, message, file, position }) => ({
        code,
        message,
        source: locate(file, position, root),
      }))
      .sort(compareSource),
  };
}

function compareSource({ source: a }: Diagnostic, { source: b }: Diagnostic): number {
  if (a.file !== b.file) return a.file < b.file ? -1 : 1;
  return a.line - b.line;
}
