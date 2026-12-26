import type { EngineRequest } from "../engine/index.js";
import { formatScanReport } from "./format-scan-report.js";
import type { Outcome } from "./outcome.js";
import { runEngine } from "./run-engine.js";

/** Sends the request of a command to the engine and says how the command ended. */
export async function runStep(request: EngineRequest): Promise<Outcome> {
  const result = await runEngine(request);
  if (result === "stopped") return { kind: "stopped", filesNote: "Nothing was written." };
  return result.ok
    ? { kind: "success", text: formatScanReport(result.value) }
    : { kind: "problem", problem: result.problem };
}
