import { fork } from "node:child_process";
import type { EngineRequest, Result, ScanReport } from "../engine/index.js";
import type { EngineAnswer } from "./engine-process.js";

/** What Windows gives as the exit code of a program that Ctrl+C ended. */
const ENDED_BY_CTRL_C = 0xc000013a;

/**
 * Runs the engine in a process of its own. The engine works without a pause, and in the same process Ctrl+C would
 * only be noticed after its work.
 */
export function runEngine(request: EngineRequest): Promise<Result<ScanReport> | "stopped"> {
  const engine = fork(new URL("./engine-process.js", import.meta.url), {
    // Carries errors with their stack and cause.
    serialization: "advanced",
    stdio: ["ignore", "ignore", "ignore", "ipc"],
  });
  return new Promise<Result<ScanReport> | "stopped">((resolve, reject) => {
    const stop = () => {
      // First, because a refused kill gives an error event.
      resolve("stopped");
      engine.kill("SIGKILL");
      // Even a killed process can hang on the disk. The command does not wait for it.
      engine.unref();
      engine.channel?.unref();
    };
    process.once("SIGINT", stop);
    engine.once("message", (answer: EngineAnswer) => {
      if (answer.kind === "result") resolve(answer.result);
      else reject(answer.error);
    });
    engine.once("error", reject);
    // Unlike "exit", "close" comes after the last message.
    engine.once("close", (code, signal) => {
      process.off("SIGINT", stop);
      // A terminal sends Ctrl+C to both processes, and this news can arrive first.
      if (signal === "SIGINT" || code === ENDED_BY_CTRL_C) resolve("stopped");
      // Changes nothing when the answer has already come.
      reject(new Error(`the engine ended without an answer (${signal ?? String(code)})`));
    });
    engine.send(request);
  });
}
