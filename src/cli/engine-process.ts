import type { EngineRequest, Result, ScanReport } from "../engine/index.js";

export type EngineAnswer =
  { kind: "result"; result: Result<ScanReport> } | { kind: "fault"; error: Error };

// `run-engine.ts` starts this file as a process of its own. It answers one request and ends.
process.once("message", (request: EngineRequest) => {
  void answer(request).then((message) => process.send?.(message));
});

async function answer(request: EngineRequest): Promise<EngineAnswer> {
  try {
    // Loaded here, so that a fault while loading is reported too.
    const { runRequest } = await import("../engine/index.js");
    return { kind: "result", result: runRequest(request) };
  } catch (error) {
    return { kind: "fault", error: error instanceof Error ? error : new Error(String(error)) };
  }
}
