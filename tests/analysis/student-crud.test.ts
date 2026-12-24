import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { analyzeProject } from "../../src/analysis/index.js";
import { hashFiles } from "../hash-files.js";

const fixture = "fixtures/student-crud";

it("reads the routes of student-crud and reports the one with unknown fields", () => {
  const before = hashFiles(fixture);
  const { routes, diagnostics } = analyzeProject(fixture);
  expect(routes.map(({ method, path }) => `${method} ${path}`)).toEqual([
    "GET /students",
    "GET /students/{id}",
    "GET /statistics",
    "POST /students",
    "PUT /students/{id}",
    "DELETE /students/{id}",
  ]);
  const report: unknown = JSON.parse(readFileSync(`${fixture}/expected/report.json`, "utf8"));
  expect(diagnostics).toEqual(report);
  expect(hashFiles(fixture)).toEqual(before);
});
