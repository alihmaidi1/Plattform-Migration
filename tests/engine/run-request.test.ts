import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { type EngineRequest, runRequest } from "../../src/engine/index.js";

const PROJECT = '{ "dependencies": { "express": "^5.1.0", "typescript": "~5.9.2" } }';
let source = "";

beforeEach(() => {
  source = mkdtempSync(join(tmpdir(), "request-"));
});

afterEach(() => {
  rmSync(source, { recursive: true, force: true });
});

it("answers scan with the report", () => {
  writeFileSync(join(source, "package.json"), PROJECT);

  expect(runRequest({ step: "scan", source })).toEqual({
    ok: true,
    value: { expressVersion: "^5.1.0", typescriptVersion: "~5.9.2" },
  });
});

it.each(["describe", "plan", "convert"] as const)(
  "says that %s is not ready and leaves the project unchanged",
  (step) => {
    writeFileSync(join(source, "package.json"), PROJECT);
    const result = runRequest(createRequest(step));

    expect(result).toEqual({
      ok: false,
      problem: {
        what: `"${step}" is not ready in this version yet.`,
        values: [],
        next: expect.stringContaining("nothing was written") as string,
      },
    });
    expect(readdirSync(source)).toEqual(["package.json"]);
    expect(readFileSync(join(source, "package.json"), "utf8")).toBe(PROJECT);
  },
);

it.each(["describe", "plan", "convert"] as const)(
  "names the problem of the folder for %s, and not that the step is missing",
  (step) => {
    expect(runRequest(createRequest(step))).toMatchObject({
      ok: false,
      problem: { what: "there is no package.json in this folder.", values: [source] },
    });
  },
);

function createRequest(step: EngineRequest["step"]): EngineRequest {
  return step === "convert" ? { step, source, output: join(source, "new") } : { step, source };
}
