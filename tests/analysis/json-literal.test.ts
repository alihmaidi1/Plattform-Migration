import { describe, expect, it } from "vitest";
import { analyzeApp, summarize } from "./analyze-source.js";

function analyzeBody(body: string) {
  return analyzeApp(`app.get("/a", (req, res) => { res.json(${body}); });`);
}

describe("static JSON", () => {
  it.each([
    [`"text"`, "text"],
    ["`text`", "text"],
    ["-1.5", -1.5],
    ["1_000", 1000],
    ["0x10", 16],
    ["true", true],
    ["false", false],
    ["null", null],
    ["[1, [2]]", [1, [2]]],
    [`{ Name: "x", "a b": { c: [] } }`, { Name: "x", "a b": { c: [] } }],
    ["{ a: 1, a: 2 }", { a: 2 }],
    ["({ a: 1 } as const)", { a: 1 }],
    ["{ a: 1 } satisfies object", { a: 1 }],
  ])("evaluates %s", (source, expected) => {
    const { routes, diagnostics } = analyzeBody(source);
    expect(diagnostics).toEqual([]);
    expect(routes.map((route) => route.steps)).toEqual([
      [{ kind: "respond", status: 200, body: { kind: "literal", value: expected } }],
    ]);
  });

  it.each([
    "undefined",
    "{ a: undefined }",
    "{ a }",
    "{ ...a }",
    "{ [a]: 1 }",
    "{ a() {} }",
    "{ get a() { return 1; } }",
    // Sets the prototype, so JSON.stringify leaves it out.
    `{ "__proto__": 1 }`,
    "[...a]",
    "[1, , 2]",
    "1n",
    // Becomes Infinity, which JSON.stringify turns into null.
    "1e999",
    "1 + 1",
    "`${a}`",
    "new Date()",
  ])("reports %s", (source) => {
    const result = analyzeBody(source);
    expect(result.routes).toEqual([]);
    expect(summarize(result)).toEqual(["unsupported-response-body app.ts:3"]);
  });
});
