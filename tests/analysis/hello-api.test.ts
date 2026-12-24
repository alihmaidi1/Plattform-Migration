import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { analyzeProject } from "../../src/analysis/index.js";
import type { Step } from "../../src/models/index.js";
import { hashFiles } from "../hash-files.js";

const fixture = "fixtures/hello-api";

function readExpected(name: string): unknown {
  return JSON.parse(readFileSync(join(fixture, "expected", name), "utf8"));
}

/** The status and body, when `Sara` is the name in the path. */
function readOnlyResponse([step]: readonly Step[]) {
  if (step?.kind !== "respond") throw new Error("The route does not start with a response");
  const { status, body } = step;
  if (body.kind === "literal") return { status, body: body.value };
  expect(body).toEqual({
    kind: "record",
    fields: {
      message: {
        kind: "text",
        parts: ["Hello, ", { kind: "input", from: "path", name: "name" }, "!"],
      },
    },
  });
  return { status, body: { message: "Hello, Sara!" } };
}

describe("hello-api", () => {
  it("gives a route for each request that the source answers", () => {
    const { routes } = analyzeProject(fixture);
    const requests = routes.map(({ method, path, steps }) => ({
      method,
      path: path.replace("{name}", "Sara"),
      contentType: "application/json; charset=utf-8",
      ...readOnlyResponse(steps),
    }));
    expect(requests).toEqual(readExpected("requests.json"));
  });

  it("records where each route was found", () => {
    expect(analyzeProject(fixture).routes.map((route) => route.source)).toEqual([
      { file: "src/app.ts", line: 6 },
      { file: "src/app.ts", line: 10 },
      { file: "src/app.ts", line: 19 },
      { file: "src/app.ts", line: 23 },
    ]);
  });

  it("reports every unsupported route", () => {
    expect(analyzeProject(fixture).diagnostics).toEqual(readExpected("report.json"));
  });

  it("does not change the source", () => {
    const before = hashFiles(fixture);
    analyzeProject(fixture);
    expect(hashFiles(fixture)).toEqual(before);
  });
});
