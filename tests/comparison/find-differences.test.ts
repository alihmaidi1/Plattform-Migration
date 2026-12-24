import { expect, it } from "vitest";
import { type AcceptedDifference, type Answers, findDifferences } from "../e2e/find-differences.js";
import type { Observed } from "../e2e/servers.js";

const json = "application/json; charset=utf-8";
const request = { method: "GET", path: "/students/0x3" };
const found: Observed = { status: 200, contentType: json, body: { id: 3 } };
const refused: Observed = { status: 400, contentType: json, body: { message: "No number" } };
const entry: AcceptedDifference = { request, express: found, aspNet: refused, reason: "0x3" };

function findProblems(answers: Answers[], accepted?: AcceptedDifference[]): string[] {
  return findDifferences(answers, accepted).map(({ problem }) => problem);
}

it("accepts the same answer", () => {
  expect(findDifferences([{ request, source: found, target: found }])).toEqual([]);
});

it.each([
  ["status", { ...found, status: 201 }],
  ["content type", { ...found, contentType: "text/plain" }],
  ["body", { ...found, body: { id: 4 } }],
])("finds another %s that is not accepted", (_name, target) => {
  const answer = { request, source: found, target };
  expect(findDifferences([answer])).toEqual([{ problem: "The answers differ", ...answer }]);
});

it("accepts an error page of Express without its text, but not with another status or a body", () => {
  const source = { status: 404, contentType: "text/html; charset=utf-8", body: "<html>" };
  const target = { status: 404, contentType: null, body: "" };
  expect(findDifferences([{ request, source, target }])).toEqual([]);
  expect(findProblems([{ request, source, target: { ...target, status: 405 } }])).toHaveLength(1);
  expect(findProblems([{ request, source, target: refused }])).toHaveLength(1);
});

it("accepts exactly the two answers of an accepted difference", () => {
  const stored = { ...request, status: 200 };
  expect(findProblems([{ request: stored, source: found, target: refused }], [entry])).toEqual([]);
});

it.each([
  [
    "answers like Express again",
    { source: found, target: found },
    "ASP.NET Core gives another answer than accepted",
  ],
  [
    "differs in another way",
    { source: found, target: { ...refused, status: 500 } },
    "ASP.NET Core gives another answer than accepted",
  ],
  [
    "is no longer what Express does",
    { source: refused, target: refused },
    "Express gives another answer than accepted",
  ],
])("finds an accepted difference that %s", (_name, answers, problem) => {
  expect(findProblems([{ request, ...answers }], [entry])).toEqual([problem]);
});

it("finds an accepted difference that no request or more than one uses", () => {
  const answer = { request, source: found, target: refused };
  const other = { request: { ...request, sent: "{}" }, source: found, target: found };
  expect(findProblems([other], [entry])).toEqual(["Accepted, but sent 0 times"]);
  expect(findProblems([answer, answer], [entry])).toEqual(["Accepted, but sent 2 times"]);
});

it("finds an accepted difference with two equal answers", () => {
  const same = { ...entry, aspNet: found };
  expect(findProblems([{ request, source: found, target: found }], [same])).toEqual([
    "Accepted, but both answers are the same",
  ]);
});
