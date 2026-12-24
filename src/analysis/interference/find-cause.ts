import type ts from "typescript";
import type { RouteModel } from "../../models/index.js";
import type { Interference } from "./find-interferences.js";

/** Finds the first code that may run before a call on the app and affect these requests. */
export function findCause(
  { call, requests }: { call: ts.CallExpression; requests: Pick<RouteModel, "method" | "path"> },
  interferences: readonly Interference[],
  loadedFiles: ReadonlySet<ts.SourceFile>,
): Interference | undefined {
  return interferences.find(
    (interference) =>
      interference.mayAffect(requests) && mayRunBefore(interference, call, loadedFiles),
  );
}

function mayRunBefore(
  { file, position, timing }: Interference,
  call: ts.CallExpression,
  loadedFiles: ReadonlySet<ts.SourceFile>,
): boolean {
  if (timing === "around-app") return true;
  // A file that the app's file does not load can only run after it, such as server.ts or a test.
  if (file !== call.getSourceFile()) return loadedFiles.has(file);
  return timing === "any-time" || position < call.getStart();
}
