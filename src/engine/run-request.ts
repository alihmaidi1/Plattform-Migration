import { type Problem, type Result, failure } from "../rules/shared/index.js";
import { type ScanReport, runScan } from "./run-scan.js";

/** One kind for each command. Every path is a full one. */
export type EngineRequest =
  | { step: "scan" | "describe" | "plan"; source: string }
  | { step: "convert"; source: string; output: string };

/** Every step begins with the check of the folder. So far, that is all that any step can do (D-051). */
export function runRequest(request: EngineRequest): Result<ScanReport> {
  const scan = runScan(request);
  if (request.step === "scan" || !scan.ok) return scan;
  return failure(reportStepNotReady(request.step));
}

function reportStepNotReady(step: string): Problem {
  return {
    what: `"${step}" is not ready in this version yet.`,
    values: [],
    next:
      "The folder is a suitable project, and nothing was written. Only the check of the\n" +
      "folder works so far. The roadmap shows what comes next:\n" +
      "  https://github.com/alihmaidi1/Plattform-Migration/blob/main/docs/roadmap.md",
  };
}
