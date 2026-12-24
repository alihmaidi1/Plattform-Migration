import { describe, expect, it } from "vitest";
import type { Field, Input, Operand } from "../../src/models/index.js";
import { analyzeApp, analyzeFiles, summarize } from "./analyze-source.js";

const body: Input = { kind: "input", from: "body", name: "body" };
const name = field(body, "name");

function field(of: Operand, fieldName: string, withoutValue: Field["withoutValue"] = "fails") {
  return { kind: "field", of, name: fieldName, withoutValue } as const;
}

/** Analyzes a handler on line 4, below `app.use(express.json())`. */
function analyzeHandler(code: string, more = "") {
  return analyzeApp(
    `app.use(express.json());\napp.post("/a", (req, res) => { ${code} });\n${more}`,
  );
}

function readSteps(code: string) {
  const { routes, diagnostics } = analyzeHandler(code);
  expect(diagnostics).toEqual([]);
  return routes[0]?.steps;
}

describe("app.use(express.json())", () => {
  const route = `app.post("/a", (req, res) => { res.json([req.body]); });`;

  it("makes the project read bodies, and later routes stay supported", () => {
    const { routes, diagnostics, requestBody } = analyzeApp(`app.use(express.json());\n${route}`);
    expect(diagnostics).toEqual([]);
    expect(routes).toHaveLength(1);
    expect(requestBody).toEqual({ withoutJson: "missing" });
  });

  it("is not there when the project does not call it", () => {
    expect(analyzeApp(`app.get("/a", (req, res) => res.json(1));`)).not.toHaveProperty(
      "requestBody",
    );
  });

  it.each([
    ["^4.18.0", "empty-object"],
    ["4", "empty-object"],
    ["^5.0.0", "missing"],
    ["^4 || ^5", "missing"],
    ["latest", "missing"],
  ])("knows what the body is without JSON in Express %s", (version, withoutJson) => {
    const { requestBody } = analyzeFiles({
      "package.json": JSON.stringify({ dependencies: { express: version } }),
      "app.ts": `import express from "express";\nconst app = express();\napp.use(express.json());`,
    });
    expect(requestBody).toEqual({ withoutJson });
  });

  it("may stand there twice, and between unsupported code and its routes", () => {
    const code = `app.use(express.json());\napp.use(express.json());\napp.use(log);\n${route}`;
    expect(summarize(analyzeApp(code))).toEqual([
      "unsupported-middleware app.ts:5",
      "affected-route app.ts:6",
    ]);
  });

  it.each([
    ["options", `app.use(express.json({ limit: "1mb" }));`],
    ["a path", `app.use("/a", express.json());`],
    ["more middleware", `app.use(express.json(), log);`],
    ["another parser", `app.use(express.urlencoded());`],
    ["the parser of another object", `app.use(other.json());`],
    ["a name for the parser", `app.use(json);`],
    ["a condition", `if (ready) app.use(express.json());`],
  ])("reports %s, and the body that nobody reads", (_name, call) => {
    const result = analyzeApp(`${call}\n${route}`);
    expect(summarize(result)).toEqual([
      "unsupported-middleware app.ts:3",
      "unsupported-request-body app.ts:4",
    ]);
    expect(result).not.toHaveProperty("requestBody");
  });

  it("reports a route above it, which Express answers without reading the body", () => {
    const result = analyzeApp(
      `app.get("/a", (req, res) => res.json(1));\napp.use(express.json());\n${route}`,
    );
    expect(summarize(result)).toEqual(["unsupported-request-body app.ts:3"]);
    expect(result.routes).toHaveLength(1);
  });

  it("reports a body that is read without it", () => {
    expect(summarize(analyzeApp(route))).toEqual(["unsupported-request-body app.ts:3"]);
    const taken = `app.post("/a", (req, res) => { const { name } = req.body; res.json([name]); });`;
    expect(summarize(analyzeApp(taken))).toEqual(["unsupported-request-body app.ts:3"]);
  });
});

describe("values of the body", () => {
  it.each([
    ["the whole body", `res.json([req.body]);`, body],
    ["a constant for the body", `const data = req.body; res.json([data]);`, body],
    ["a field", `res.json([req.body.name]);`, name],
    ["a field in brackets", `res.json([(req.body as any)["name"]]);`, name],
    [
      "a field that may have no body",
      `res.json([req.body?.name]);`,
      field(body, "name", "missing"),
    ],
    ["a field of a field", `res.json([req.body.name.first]);`, field(name, "first")],
  ])("reads %s", (_name, code, value) => {
    expect(readSteps(code)).toEqual([
      { kind: "respond", status: 200, body: { kind: "list", items: [value] } },
    ]);
  });

  it("stores taken names at their place, because reading them can fail", () => {
    const code = `if (!req.query.q) return res.json(1); const { name, mail: to } = req.body; res.json([to]);`;
    expect(readSteps(code)).toMatchObject([
      { kind: "decide" },
      { kind: "keep", name: "name", value: name },
      { kind: "keep", name: "to", value: field(body, "mail") },
      { body: { items: [{ kind: "named", name: "to", can: ["json"] }] } },
    ]);
  });

  it("stores an object and an answer that can fail, and no other constant", () => {
    const code = `const student = { name: req.body.name }; const isEmpty = req.body.name === ""; const safe = [req.body?.name]; res.json([student, isEmpty, safe, req.body]);`;
    expect(readSteps(code)).toMatchObject([
      { kind: "keep", name: "student", value: { kind: "record" } },
      { kind: "keep", name: "isEmpty", value: { kind: "truth" } },
      {
        body: {
          items: [
            { kind: "named", name: "student", can: ["object"] },
            { kind: "named", name: "isEmpty", can: ["boolean"] },
            { kind: "list" },
            body,
          ],
        },
      },
    ]);
  });

  it.each([
    ["a member of every object", `res.json([req.body.toString]);`],
    ["an item of a list", `res.json([req.body["0"]]);`],
    ["a computed name", `res.json([req.body[req.query.q]]);`],
    ["a field behind an optional one", `res.json([req.body?.name.first]);`],
    ["a field of a query value", `res.json([req.query.q.name]);`],
    ["the whole body as the response", `res.json(req.body);`],
    ["a spread", `res.json({ ...req.body });`],
  ])("reports %s", (_name, code) => {
    expect(summarize(analyzeHandler(code))).toEqual(["unsupported-response-body app.ts:4"]);
  });

  it.each([
    ["a default", `const { name = "x" } = req.body; res.json([name]);`],
    ["the rest", `const { ...all } = req.body; res.json(1);`],
    ["no name", `const {} = req.body; res.json(1);`],
    ["a pattern inside", `const { a: { b } } = req.body; res.json(1);`],
    ["a stored condition of two values", `const ok = req.body.a && req.body.b; res.json(1);`],
    ["a change of the body", `req.body.name = "x"; res.json(1);`],
  ])("reports %s", (_name, code) => {
    expect(summarize(analyzeHandler(code))).toEqual(["unsupported-route-handler app.ts:4"]);
  });
});

describe("conditions on the body", () => {
  it.each([
    [`req.body.name`, { kind: "filled", input: name }],
    [`req.body.name === 5`, { kind: "equals", input: name, to: 5 }],
    [`-1 === req.body.name`, { kind: "equals", input: name, to: -1 }],
    [`req.body.name === true`, { kind: "equals", input: name, to: true }],
    [`req.body.name === null`, { kind: "null", input: name }],
    [`req.body.name === undefined`, { kind: "missing", input: name }],
    [`typeof req.body.name === "undefined"`, { kind: "missing", input: name }],
    [`typeof req.body.name === "number"`, { kind: "typed", input: name, as: "number" }],
    [`typeof req.body.name === "boolean"`, { kind: "typed", input: name, as: "boolean" }],
    [`req.body.name === req.body.b`, { kind: "equals", input: name, to: field(body, "b") }],
  ])("reads %s", (code, condition) => {
    // The type of a field is certain only when no more of the body is used.
    expect(readSteps(`if (${code}) return res.json(1); res.json([req.body]);`)).toMatchObject([
      { kind: "decide", condition },
      {},
    ]);
  });

  it.each([
    `typeof req.body.name === "object"`,
    `req.body.age > 5`,
    `req.body.name == null`,
    `Array.isArray(req.body)`,
    `req.query.q === 5`,
    `req.query.q === null`,
  ])("reports %s", (code) => {
    expect(summarize(analyzeHandler(`if (${code}) return res.json(1); res.json(2);`))).toEqual([
      "unsupported-route-handler app.ts:4",
    ]);
  });
});

describe("functions that get the body", () => {
  it("allows for every value that a call gives, also when an earlier call gives a text", () => {
    const { routes, diagnostics } = analyzeHandler(
      `res.json([f("a"), f(req.body.age), g(req.body)]);`,
      `function f(value) { return value === 5; }\nfunction g(data) { return data.name; }`,
    );
    expect(diagnostics).toEqual([]);
    expect(routes[0]?.steps).toMatchObject([
      {
        body: {
          items: [
            { function: { parameters: [{ can: ["text", "json"] }], result: ["boolean"] } },
            {},
            { function: { result: ["json"] } },
          ],
        },
      },
    ]);
  });

  it("stores an answer of a function that can fail", () => {
    const { routes } = analyzeHandler(
      `const bad = !f(req.body); res.json([bad]);`,
      `function f(data) { return data.name === "a"; }`,
    );
    expect(routes[0]?.steps[0]).toMatchObject({ kind: "keep", name: "bad" });
  });

  it("reports a field that is sent as null by the function and as nothing by the request", () => {
    const result = analyzeHandler(
      `res.json({ a: f(req.body) });`,
      `function f(data) { if (data.a) return data.a; return null; }`,
    );
    expect(summarize(result)).toEqual(["unsupported-response-body app.ts:4"]);
  });
});
