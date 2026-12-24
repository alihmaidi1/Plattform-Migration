import { describe, expect, it } from "vitest";
import type { Step } from "../../src/models/index.js";
import { analyzeFiles, summarize } from "./analyze-source.js";

/** Analyzes a function `f` of rules.ts. The routes start on line 5 of app.ts. */
function analyzeHelper(code: string, routes: string, imported = "f") {
  return analyzeFiles({
    "app.ts": `import express from "express";
import { ${imported} } from "./rules";
const app = express();
app.use(express.json());
${routes}`,
    "rules.ts": code,
  });
}

function analyzeUse(code: string, use: string) {
  return analyzeHelper(code, `app.get("/a/:id", (req, res) => { ${use} });`);
}

function findAnswer(steps: readonly Step[] = []) {
  const step = steps.find(({ kind }) => kind === "answer");
  return step?.kind === "answer" ? step.call : undefined;
}

const send = `export const f = (res, x) => res.json({ x });`;

describe("functions that get the response", () => {
  it("reads one that answers", () => {
    const code = `// Nobody\nexport function f(res: Response) { res.status(404).json("none"); }`;
    const { routes, diagnostics } = analyzeUse(code, "f(res);");
    expect(diagnostics).toEqual([]);
    expect(routes[0]?.steps).toEqual([
      {
        kind: "answer",
        call: {
          kind: "call",
          function: {
            name: "f",
            parameters: [],
            steps: [{ kind: "respond", status: 404, body: { kind: "literal", value: "none" } }],
            result: [],
            givesAnswers: true,
            source: { file: "rules.ts", line: 2 },
            comments: ["Nobody"],
            lostComments: [],
          },
          arguments: [],
        },
      },
    ]);
  });

  it.each([
    ["behind return", `return f(res, "a");`],
    ["before an empty return", `if (req.query.q) { f(res, "a"); return; } res.json(1);`],
    ["in both branches", `if (req.query.q) f(res, "a"); else f(res, "b");`],
    ["with a number", `f(res, 1);`],
    ["with a text of the request", "f(res, `${req.params.id}!`);"],
    ["with an object", `const x = { a: [req.query.q] }; f(res, x);`],
    ["with a list", `f(res, [1, "a"]);`],
  ])("allows a call %s", (_name, use) => {
    expect(analyzeUse(send, use).diagnostics).toEqual([]);
  });

  it("knows that a value is there after an answer", () => {
    const code = `const all = [{ id: "1", name: "a" }];
export const find = (id: string) => all.find((one) => one.id === id);
export const f = (res) => res.status(404).json(1);`;
    const use = `const one = find(req.params.id); if (!one) return f(res); res.json(one);`;
    const route = `app.get("/a/:id", (req, res) => { ${use} });`;
    expect(analyzeHelper(code, route, "f, find").diagnostics).toEqual([]);
  });

  it("reads one that calls others, with the request", () => {
    const code = `const getId = (req) => req.params.id;
const deny = (req, res) => res.json({ id: getId(req), name: req.body.name });
export const f = (request, response) => { if (request.query.a) return deny(request, response); response.json(1); };`;
    const { routes, diagnostics } = analyzeUse(code, "f(req, res);");
    expect(diagnostics).toEqual([]);
    expect(findAnswer(routes[0]?.steps)).toMatchObject({
      function: { getsRequest: true, givesAnswers: true, parameters: [] },
      arguments: [],
    });
  });

  it("works in middleware", () => {
    const code = `export const f = (res, status) => res.status(status).json(1);`;
    const use = `app.use((req, res, next) => { if (req.query.a) return f(res, 401); next(); });
app.get("/a", (req, res) => f(res, 200));`;
    expect(analyzeHelper(code, use).diagnostics).toEqual([]);
  });

  it.each([
    ["does not answer in every case", `export const f = (res, x) => { if (x) res.json(x); };`],
    [
      "says whether it answered",
      `export const f = (res, x) => { if (x) { res.json(x); return true; } return false; };`,
    ],
    ["is async", `export const f = async (res, x) => res.json(x);`],
    ["calls itself", `export const f = (res, x) => f(res, x);`],
    ["keeps the response", `export const f = (res, x) => { const r = res; r.json(x); };`],
    ["does more", `export const f = (res, x) => { console.log(x); res.json(x); };`],
  ])("reports one that %s", (_name, code) => {
    const { routes, diagnostics } = analyzeUse(code, `f(res, "a");`);
    expect(routes).toEqual([]);
    expect(diagnostics).toMatchObject([{ source: { file: "app.ts", line: 5 } }]);
    expect(diagnostics[0]?.cause?.file).toBe("rules.ts");
  });

  it.each([
    ["whose result is used", `if (f(res, "a")) return; res.json(1);`],
    ["whose result is stored", `const x = f(res, "a"); res.json(x);`],
    ["with code behind it", `f(res, "a"); res.json(1);`],
    ["that hides the response", `f({ res }, "a");`],
    ["with the response twice", `f(res, res);`],
    ["with null", `f(res, null);`],
    ["without a value", `f(res);`],
  ])("reports a call %s", (_name, use) => {
    const { routes, diagnostics } = analyzeUse(send, use);
    expect(routes).toEqual([]);
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]?.source).toEqual({ file: "app.ts", line: 5 });
  });

  it("reports next as an argument", () => {
    const code = `export const f = (res, next) => { next(); };`;
    const use = `app.get("/a", (req, res, next) => f(res, next), (req, res) => res.json(1));`;
    expect(summarize(analyzeHelper(code, use))).toEqual(["unsupported-function app.ts:5"]);
  });

  it("reports a parameter that is the response in one call only", () => {
    const code = `export const f = (res, x) => res.json(1);`;
    const use = `app.get("/a", (req, res) => f(res, "a"));\napp.get("/b", (req, res) => f("a", res));`;
    expect(summarize(analyzeHelper(code, use))).toEqual(["unsupported-function app.ts:6"]);
  });
});

describe("a parameter that gets an item in one call", () => {
  const list = `const all = [{ id: "1" }];\nexport const find = (id: string) => all.find((one) => one.id === id);`;
  const routes = (value: string) => `app.get("/a/:id", (req, res) => f(res, find(req.params.id)));
app.post("/b", (req, res) => f(res, ${value}));`;
  const analyzeMixed = (code: string, value: string) =>
    analyzeHelper(`${list}\nexport const f = ${code}`, routes(value), "f, find");

  it("still can be missing when another call gives it a value of the body", () => {
    const { routes: found, diagnostics } = analyzeMixed(
      "(res, x) => res.json({ x });",
      "req.body.x",
    );
    expect(diagnostics).toEqual([]);
    expect(findAnswer(found[0]?.steps)?.function.parameters).toMatchObject([
      { can: ["object", "missing", "json"] },
    ]);
    expect(summarize(analyzeMixed("(res, x) => res.json(x);", "req.body.x"))).toEqual([
      "unsupported-response-body app.ts:5",
      "unsupported-response-body app.ts:6",
    ]);
  });

  it("reports an if when another call gives it a number", () => {
    const code = "(res, x) => { if (!x) return res.json(1); res.json(x); };";
    expect(summarize(analyzeMixed(code, "Number(req.query.x)"))).toEqual([
      "unsupported-route-handler app.ts:5",
      "unsupported-route-handler app.ts:6",
    ]);
  });
});

it.each(["app.use(f);\nCALL", "CALL\napp.use(f);"])(
  "reports a function that is middleware and gets another value in a call: %s",
  (order) => {
    const code = `export const f = (req, res, _what) => { res.json(1); };`;
    const call = `app.get("/a", (req, res) => f(req, res, "x"));`;
    const { diagnostics } = analyzeHelper(code, order.replace("CALL", call));
    expect(diagnostics.map(({ message }) => message).join()).toContain("another call gives it");
  },
);

it("keeps the reason why an argument cannot be read", () => {
  const code = `const getId = (req) => req.params.id;\nexport { getId };\n${send}`;
  const use = `app.get("/b", (req, res) => f(res, getId(req)));`;
  const { diagnostics } = analyzeHelper(code, use, "f, getId");
  expect(diagnostics[0]?.message).toContain("req.params.id");
});

describe("a status that a function gets", () => {
  const code = `export const f = (res, status) => res.status(status).json({ status });`;
  const g = `${code}\nexport const g = (res, code) => f(res, code);`;

  it("knows every number that the calls give, also through another function", () => {
    const use = `app.get("/a", (req, res) => f(res, 404));\napp.get("/b", (req, res) => g(res, 500));`;
    const { routes, diagnostics } = analyzeHelper(g, use, "f, g");
    expect(diagnostics).toEqual([]);
    expect(findAnswer(routes[0]?.steps)?.function.steps).toMatchObject([
      { status: { kind: "named", name: "status", numbers: [404, 500] } },
    ]);
  });

  it.each([
    ["without a body", "204"],
    ["that no status can be", "1000"],
    ["that is not whole", "404.5"],
    ["of the request", "Number(req.query.status)"],
    ["that is a text", `"404"`],
  ])("reports every use when one call gives a number %s", (_name, status) => {
    const use = `app.get("/a", (req, res) => f(res, 404));\napp.get("/b", (req, res) => f(res, ${status}));`;
    expect(summarize(analyzeHelper(code, use))).toEqual([
      "unsupported-response-status app.ts:5",
      "unsupported-response-status app.ts:6",
    ]);
  });
});

describe("functions that get the request", () => {
  const code = `const getId = (req) => req.params.id;\nexport const f = (req, x) => getId(req) === x;`;

  it("reads one that computes a value", () => {
    const use = `if (f(req, "1")) return res.json(1); res.json(2);`;
    expect(analyzeUse(code, use).diagnostics).toEqual([]);
  });

  it("reports a value of the path that the route does not have", () => {
    const use = `app.get("/a/:name", (req, res) => res.json(f(req, "1")));`;
    const result = analyzeHelper(code, use);
    expect(summarize(result)).toEqual(["unsupported-route-handler app.ts:5"]);
    expect(result.diagnostics[0]?.message).toContain("req.params.id");
    const middleware = `app.use((req, res, next) => { if (f(req, "1")) return res.json(1); next(); });`;
    expect(summarize(analyzeHelper(code, middleware))).toEqual(["unsupported-middleware app.ts:5"]);
  });

  it("reports one that reads the body where there is none", () => {
    const files = { "rules.ts": `export const f = (req) => req.body.name;` };
    const start = `import express from "express";\nimport { f } from "./rules";\nconst app = express();\n`;
    const check = `(req, res, next) => { if (f(req) === "a") return res.json(1); next(); }`;
    const above = `${start}app.use(${check});\napp.use(express.json());`;
    expect(summarize(analyzeFiles({ "app.ts": above, ...files }))).toEqual([
      "unsupported-request-body app.ts:4",
    ]);
    const without = `${start}app.get("/a", (req, res) => res.json([f(req)]));`;
    expect(summarize(analyzeFiles({ "app.ts": without, ...files }))).toEqual([
      "unsupported-request-body app.ts:4",
    ]);
  });
});
