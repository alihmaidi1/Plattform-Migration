import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { analyzeProject } from "../../src/analysis/analyze-project.js";

const fixture = "fixtures/hello-api";

function readExpected(name: string): unknown {
  return JSON.parse(readFileSync(join(fixture, "expected", name), "utf8"));
}

function hashFiles(folder: string) {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .sort()
    .map((path) => [path, createHash("sha256").update(readFileSync(path)).digest("hex")]);
}

describe("hello-api", () => {
  it("gives a route for each request that the source answers with static JSON", () => {
    const { routes } = analyzeProject(fixture);
    const requests = routes.map(({ method, path, response }) => ({
      method,
      path,
      status: response.status,
      contentType: "application/json; charset=utf-8",
      body: response.body,
    }));
    expect(requests).toEqual(readExpected("requests.json"));
  });

  it("records where each route was found", () => {
    expect(analyzeProject(fixture).routes.map((route) => route.source)).toEqual([
      { file: "src/app.ts", line: 6 },
      { file: "src/app.ts", line: 10 },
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
