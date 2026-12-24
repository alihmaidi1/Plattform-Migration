import { describe, expect, it } from "vitest";
import type { Input } from "../../src/models/index.js";
import { analyzeApp, summarize } from "./analyze-source.js";

const id: Input = { kind: "input", from: "path", name: "id" };
const q: Input = { kind: "input", from: "query", name: "q" };

function respond(value: number) {
  return { kind: "respond", status: 200, body: { kind: "literal", value } };
}

/** Analyzes a handler of `/a/:id` that starts on line 3. */
function analyzeHandler(body: string) {
  return analyzeApp(`app.get("/a/:id", (req, res) => { ${body} });`);
}

function readSteps(body: string) {
  const { routes, diagnostics } = analyzeHandler(body);
  expect(diagnostics).toEqual([]);
  return routes[0]?.steps;
}

describe("values of the request", () => {
  it.each([
    ["a parameter", `res.json({ v: req.params.id });`, id],
    ["a name in brackets", `res.json({ v: req.params["id"] });`, id],
    ["a query value", `res.json({ v: req.query.q });`, q],
    ["a cast", `res.json({ v: (req.query.q as string)! });`, q],
    ["a constant", `const v = req.params.id; res.json({ v: v });`, id],
    ["a short property", `const v = req.params.id; res.json({ v });`, id],
    ["a taken name", `const { id } = req.params; res.json({ v: id });`, id],
    ["a renamed one", `const { q: w } = req.query; res.json({ v: w });`, q],
    ["a constant for all", `const p = req.params; const { id } = p; res.json({ v: id });`, id],
  ])("reads %s", (_name, body, input) => {
    expect(readSteps(body)).toEqual([
      { kind: "respond", status: 200, body: { kind: "record", fields: { v: input } } },
    ]);
  });

  it("joins a text, and keeps a static one as a literal", () => {
    const body = "const a = `x${1}`; res.json([`${a}-${req.params.id}`, a, `${null}`]);";
    expect(readSteps(body)).toMatchObject([
      {
        body: {
          kind: "list",
          items: [
            { kind: "text", parts: ["x1-", id] },
            { kind: "literal", value: "x1" },
            { kind: "literal", value: "null" },
          ],
        },
      },
    ]);
  });

  it.each([
    ["a name that is not in the path", `res.json([req.params.name]);`],
    ["another case", `res.json([req.params.ID]);`],
    ["a member of every object", `res.json([req.query.toString]);`],
    ["the whole query", `res.json({ query: req.query });`],
    ["another part of the request", `res.json([req.url]);`],
    ["a query value as the whole response", `res.json(req.query.q);`],
    ["an object in a text", "res.json(`${{}}`);"],
    ["a name from outside", `res.json([outside]);`],
  ])("reports %s", (_name, body) => {
    expect(summarize(analyzeHandler(body))).toEqual(["unsupported-response-body app.ts:3"]);
  });

  it.each([
    ["a variable that can change", `let v = req.params.id; res.json(v);`],
    ["a default", `const { q = "x" } = req.query; res.json([q]);`],
    ["the rest", `const { ...all } = req.query; res.json(1);`],
    ["a call, even when nobody uses it", `const v = load(); res.json(1);`],
    ["a call whose result nobody takes", `const {} = audit(req); res.json(1);`],
    ["a constant of itself", `const v = v; res.json(1);`],
    ["a value used before it is there", `const v = w; const w = 1; res.json(v);`],
  ])("reports %s", (_name, body) => {
    expect(summarize(analyzeHandler(body))).toEqual(["unsupported-route-handler app.ts:3"]);
  });

  it("does not take a value of another object for one of the request", () => {
    const result = analyzeApp(
      `const other = { params: { id: 1 } };\napp.get("/:id", (req, res) => { res.json([other.params.id]); });`,
    );
    expect(summarize(result)).toEqual(["unsupported-response-body app.ts:4"]);
  });
});

describe("conditions", () => {
  it.each([
    [`req.params.id === "1"`, { kind: "equals", input: id, to: "1" }],
    [`"1" === req.params.id`, { kind: "equals", input: id, to: "1" }],
    [`req.params.id === req.query.q`, { kind: "equals", input: id, to: q }],
    [`req.query.q === undefined`, { kind: "missing", input: q }],
    [`typeof req.query.q === "string"`, { kind: "typed", input: q, as: "text" }],
    [`req.query.q`, { kind: "filled", input: q }],
    [`!req.query.q`, { kind: "not", condition: { kind: "filled", input: q } }],
    [
      `req.query.q !== "a" && (req.params.id || req.query.q)`,
      {
        kind: "all",
        conditions: [
          { kind: "not", condition: { kind: "equals", input: q, to: "a" } },
          {
            kind: "any",
            conditions: [
              { kind: "filled", input: id },
              { kind: "filled", input: q },
            ],
          },
        ],
      },
    ],
  ])("reads %s", (condition, expected) => {
    const steps = [
      { kind: "decide", condition: expected, then: [respond(1)], otherwise: [] },
      respond(2),
    ];
    expect(readSteps(`if (${condition}) return res.json(1); res.json(2);`)).toEqual(steps);
    const named = `const c = ${condition}; if (c) return res.json(1); res.json(2);`;
    expect(readSteps(named)).toEqual(steps);
  });

  it.each([
    `req.params.id == "1"`,
    `req.params.id === 1`,
    `req.query.q === null`,
    `req.query.q === req.query.q`,
    `typeof req.query.q === "object"`,
    `req.params.id > "1"`,
    `req.params.id.length`,
    `true`,
    `"a" === "a"`,
    `isAdmin(req)`,
    `req.headers.a`,
  ])("reports %s", (condition) => {
    const result = analyzeHandler(`if (${condition}) return res.json(1);\nres.json(2);`);
    expect(result.routes).toEqual([]);
    expect(summarize(result)).toEqual(["unsupported-route-handler app.ts:3"]);
  });
});

describe("the end of a handler", () => {
  const isOne = `req.params.id === "1"`;

  it.each([
    ["two branches without return", `if (${isOne}) res.json(1); else { res.json(2); }`],
    ["a return after the response", `if (${isOne}) { res.json(1); return; } res.json(2); return;`],
    ["a return in one branch only", `if (${isOne}) return res.json(1); else res.json(2);`],
  ])("reads %s", (_name, body) => {
    expect(readSteps(body)).toHaveLength(body.includes("else") ? 1 : 2);
  });

  it.each([
    ["code after a response", `res.json(1);\nlog();`, 4],
    ["a second response", `if (${isOne}) res.json(1);\nres.json(2);`, 3],
    ["a branch without a response", `if (${isOne}) return res.json(1);`, 3],
    ["a return without a response", `return;`, 3],
    ["code after a return", `return res.json(1);\nres.json(2);`, 4],
    ["a loop", `for (;;) res.json(1);`, 3],
    ["a changed response", `if (${isOne}) {\nres.set("a", "b"); }\nres.json(2);`, 4],
  ])("reports %s", (_name, body, line) => {
    const result = analyzeHandler(body);
    expect(result.routes).toEqual([]);
    expect(summarize(result)).toEqual([`unsupported-route-handler app.ts:${String(line)}`]);
  });
});
