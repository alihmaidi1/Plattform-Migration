import { describe, expect, it } from "vitest";
import type { FunctionModel, Step } from "../../src/models/index.js";
import { analyzeFiles, summarize } from "./analyze-source.js";

const START = `import express from "express";\nconst app = express();\n`;

/** Analyzes an app whose import and route are on lines 3 and 4, next to other files. */
function analyzeWith(files: Record<string, string>, imported: string, route: string) {
  return analyzeFiles({ "app.ts": `${START}${imported}\n${route}`, ...files });
}

/** Analyzes a function `f` of rules.ts that the route calls with the ID and a query value. */
function analyzeFunction(code: string, use = "res.json([f(req.params.id)]);") {
  return analyzeWith(
    { "rules.ts": code },
    `import { f } from "./rules";`,
    `app.get("/a/:id", (req, res) => { ${use} });`,
  );
}

function readCalled(code: string, use?: string): FunctionModel | undefined {
  const { routes, diagnostics } = analyzeFunction(code, use);
  expect(diagnostics).toEqual([]);
  return findCalled(routes[0]?.steps ?? []);
}

function findCalled(steps: readonly Step[]): FunctionModel | undefined {
  const [step] = steps;
  if (step?.kind === "keep" && step.value.kind === "call") return step.value.function;
  if (step?.kind !== "respond" || step.body.kind !== "list") return;
  const [item] = step.body.items;
  return item?.kind === "call" ? item.function : undefined;
}

describe("the function of a route", () => {
  const get = `(req, res) => { res.json(1); }`;

  it.each<[string, string, string, string]>([
    [
      "a function",
      `import { get } from "./c";`,
      "get",
      `export function get${get.replace("=>", "")}`,
    ],
    ["a constant", `import { get } from "./c";`, "get", `export const get = ${get};`],
    [
      "another name",
      `import { get as x } from "./c";`,
      "x",
      `const a = ${get};\nexport { a as get };`,
    ],
    ["a default export", `import x from "./c";`, "x", `export default ${get};`],
    ["a named default", `import x from "./c";`, "x", `const get = ${get};\nexport default get;`],
    ["a whole module", `import * as c from "./c";`, "c.get", `export const get = ${get};`],
  ])("follows %s into its file", (_name, imported, handler, code) => {
    const { routes, diagnostics } = analyzeWith(
      { "c.ts": code },
      imported,
      `app.get("/a", ${handler});`,
    );
    expect(diagnostics).toEqual([]);
    expect(routes).toMatchObject([
      {
        steps: [{ kind: "respond", status: 200, body: { kind: "literal", value: 1 } }],
        source: { file: "app.ts", line: 4 },
        handler: { file: "c.ts", line: 1 },
      },
    ]);
  });

  it("follows an export through another file, an alias and overloads", () => {
    const { routes, diagnostics } = analyzeWith(
      {
        "tsconfig.json": `{ "compilerOptions": { "paths": { "@/*": ["./*"] } } }`,
        "index.ts": `export * from "./c";`,
        "c.ts": `// first\nexport function get(a, b): void;\nexport function get(req, res) { res.json(1); }`,
      },
      `import { get } from "@/index";`,
      `app.get("/a", get);`,
    );
    expect(diagnostics).toEqual([]);
    expect(routes[0]).toMatchObject({ handler: { file: "c.ts", line: 3 }, comments: ["first"] });
  });

  it("reads a function that stands below the route in the same file", () => {
    const { routes } = analyzeWith(
      {},
      "",
      `app.get("/a", get);\nfunction get(q, r) { r.json(1); }`,
    );
    expect(routes[0]?.handler).toEqual({ file: "app.ts", line: 5 });
  });

  it("copies the comments above the function and lists those inside", () => {
    const { routes } = analyzeWith(
      { "c.ts": `// two\nexport const get = (req, res) => {\n// inside\nres.json(1); };` },
      `import { get } from "./c";`,
      `// one\napp.get("/a", get);`,
    );
    expect(routes[0]).toMatchObject({
      comments: ["one", "two"],
      lostComments: [{ file: "c.ts", line: 3 }],
    });
  });

  it.each<[string, string]>([
    ["a constant that is created later", `app.get("/a", get); const get = ${get};`],
    ["a variable that can change", `let get = ${get}; app.get("/a", get);`],
    ["the result of a call", `const get = wrap(${get}); app.get("/a", get);`],
    ["a member of an object", `const c = { get: ${get} }; app.get("/a", c.get);`],
    [
      "a changed copy of a module",
      `import * as c from "./c"; const d: typeof c = { ...c, get: ${get} }; app.get("/a", d.get);`,
    ],
    ["a copy of a module", `import * as c from "./c"; const d = { ...c }; app.get("/a", d.get);`],
    ["a function in a block", `{ function get(q, r) { r.json(1); } app.get("/a", get); }`],
    ["a function of a package", `import get from "handlers"; app.get("/a", get);`],
  ])("reports %s", (_name, code) => {
    const file = `export function get(q, r) { r.json(2); }`;
    const result = analyzeWith({ "c.ts": file }, "", code);
    expect(result.routes).toEqual([]);
    expect(result.diagnostics).toHaveLength(1);
    expect(result.diagnostics[0]?.cause).toBeUndefined();
  });

  it("reports the route, and names the line in the other file as the cause", () => {
    const result = analyzeWith(
      { "c.ts": `export const get = (req, res) => {\n  res.send("a");\n};` },
      `import { get } from "./c";`,
      `app.get("/a", get);`,
    );
    expect(result.routes).toEqual([]);
    expect(result.diagnostics).toMatchObject([
      {
        code: "unsupported-route-handler",
        source: { file: "app.ts", line: 4 },
        cause: { file: "c.ts", line: 2 },
      },
    ]);
  });

  it.each([
    ["c.js", "a JavaScript file", `export const get = ${get};`],
    ["c.ts", "a file with a syntax error", `export const get = ${get};\nconst = 1;`],
  ])("does not read %s, %s", (file, _name, code) => {
    const result = analyzeWith(
      { [file]: code },
      `import { get } from "./c";`,
      `app.get("/a", get);`,
    );
    expect(result.routes).toEqual([]);
    expect(summarize(result)).toContain("unsupported-function app.ts:4");
  });
});

describe("functions that compute a value", () => {
  it("reads parameters, steps, the result and the place", () => {
    const code = `// Known\nexport function f(id: string) {\n  if (id === "1") return "one";\n  return undefined;\n}`;
    const id = { kind: "named", name: "id", can: ["text"] };
    expect(readCalled(code)).toEqual({
      name: "f",
      parameters: [id],
      steps: [
        {
          kind: "decide",
          condition: { kind: "equals", input: id, to: "1" },
          then: [{ kind: "return", value: { kind: "literal", value: "one" } }],
          otherwise: [],
        },
        { kind: "return", value: { kind: "nothing" } },
      ],
      result: ["text", "missing"],
      source: { file: "rules.ts", line: 2 },
      comments: ["Known"],
      lostComments: [],
    });
  });

  it.each<[string, string[]]>([
    [`(x) => x`, ["text"]],
    [`(x) => x === "1"`, ["boolean"]],
    [`(x) => !x`, ["boolean"]],
    [`(x) => { if (x) return null; return { x }; }`, ["null", "object"]],
    [`(x) => { if (x) return 1; }`, ["number", "missing"]],
    [`(x) => {}`, ["missing"]],
    ["(x) => `a${x}`", ["text"]],
    [`(x) => g(x)`, ["text"]],
  ])("knows what %s gives back", (code, kinds) => {
    expect(readCalled(`const g = (y) => "g";\nexport const f = ${code};`)?.result).toEqual(kinds);
  });

  it("allows for everything that the calls give to a parameter", () => {
    const use = `const a = f(req.params.id); if (f(req.query.q)) return res.json(1); res.json(2);`;
    expect(readCalled(`export const f = (x) => x === "1";`, use)?.parameters).toMatchObject([
      { can: ["text", "texts", "missing"] },
    ]);
    const inner = `const g = (y) => y === "1";\nexport const f = (x) => g(x);`;
    const { routes } = analyzeFunction(inner, "res.json([f(req.query.q)]);");
    expect(JSON.stringify(routes)).not.toContain(`"can":["text"]`);
  });

  it("stores a result once, under a name of its own", () => {
    const use = `const e = f("a"); if (e === "b") { const e = f("c"); return res.json([e]); } res.json([e]);`;
    const { routes, diagnostics } = analyzeFunction(`export const f = (x) => x;`, use);
    expect(diagnostics).toEqual([]);
    const named = (name: string) => ({ body: { items: [{ kind: "named", name }] } });
    expect(routes[0]?.steps).toMatchObject([
      { kind: "keep", name: "e" },
      { kind: "decide", then: [{ kind: "keep", name: "e#2" }, named("e#2")] },
      named("e"),
    ]);
  });

  it.each<[string, string, string, number]>([
    ["an async function", `export const f = async (x) => x;`, "unsupported-function", 1],
    ["a generator", `export function* f(x) { return x; }`, "unsupported-function", 1],
    ["a default", `export const f = (x = "1") => x;`, "unsupported-function", 1],
    ["a function that calls itself", `export const f = (x) => f(x);`, "unsupported-function", 1],
    [
      "a call without a use",
      `const g = () => 1;\nexport const f = (x) => {\ng(); return x; };`,
      "unsupported-function",
      3,
    ],
    [
      "a value from outside",
      `const list = [];\nexport const f = (x) => list;`,
      "unsupported-function",
      2,
    ],
    ["a calculation", `export const f = (x) =>\nx + 1;`, "unsupported-function", 2],
    [
      "a function of a function",
      `const g = (y) =>\ny.length;\nexport const f = (x) => g(x);`,
      "unsupported-function",
      2,
    ],
    [
      "a changed parameter",
      `export const f = (x) => {\nx = "1"; return x; };`,
      "unsupported-function",
      2,
    ],
    ["a loop", `export const f = (x) => {\nfor (;;) {} };`, "unsupported-function", 2],
  ])("reports %s with the route and the cause", (_name, code, expected, line) => {
    const result = analyzeFunction(code);
    expect(result.routes).toEqual([]);
    expect(result.diagnostics).toMatchObject([
      {
        code: expected,
        source: { file: "app.ts", line: 4 },
        cause: { file: "rules.ts", line },
      },
    ]);
  });

  it.each([
    ["too few values", `res.json([f()]);`],
    ["too many values", `res.json([f("a", "b")]);`],
    ["a spread", `res.json([f(...["a"])]);`],
    ["the request", `res.json([f(req)]);`],
    ["an object", `res.json([f({ a: 1 })]);`],
    ["a text with values in it", "res.json([f(`${req.params.id}!`)]);"],
    ["true or false", `res.json([f(f("a") === "b")]);`],
  ])("reports a call with %s", (_name, use) => {
    const result = analyzeFunction(`export const f = (x) => x;`, use);
    expect(summarize(result)).toEqual(["unsupported-function app.ts:4"]);
  });

  it.each<[string, string, string]>([
    [
      "a condition on a number",
      `(x) => { if (x) return 0; return "1"; }`,
      `if (f("a")) return res.json(1); res.json(2);`,
    ],
    [
      "undefined for a value that is null",
      `(x) => { if (x) return null; return "1"; }`,
      `if (f("a") === undefined) return res.json(1); res.json(2);`,
    ],
    [
      "null for a value that is missing",
      `(x) => { if (x) return undefined; return "1"; }`,
      `if (f("a") === null) return res.json(1); res.json(2);`,
    ],
    [
      "a text and true",
      `(x) => x === "1"`,
      `if (f("a") === "true") return res.json(1); res.json(2);`,
    ],
    [
      "two values that may be lists",
      `(x) => x`,
      `if (f(req.query.a) === req.query.a) return res.json(1); res.json(2);`,
    ],
    ["true in a text", `(x) => x === "1"`, 'res.json(`${f("a")}`);'],
    ["a missing value as the whole response", `(x) => {}`, `res.json(f("a"));`],
    [
      "a field that is missing or null",
      `(x) => { if (x) return null; }`,
      `res.json({ a: f("a") });`,
    ],
  ])("reports %s", (_name, code, use) => {
    const result = analyzeFunction(`export const f = ${code};`, use);
    expect(result.routes).toEqual([]);
    expect(result.diagnostics).toHaveLength(1);
    expect(result.diagnostics[0]?.source).toEqual({ file: "app.ts", line: 4 });
  });

  it("reads long chains of functions quickly", () => {
    const chain = Array.from({ length: 30 }, (_, index) => {
      const next = `f${String(index + 1)}`;
      return `function f${String(index)}(x) { if (${next}(x) === ${next}("a")) return ${next}(x); return "b"; }`;
    });
    const code = `${chain.join("\n")}\nfunction f30(x) { return x; }\nexport { f0 as f };`;
    expect(analyzeFunction(code).diagnostics).toEqual([]);
  });
});

it("reads true and false in a response", () => {
  const use = `res.json({ a: req.params.id === "1", b: req.query.q && true });`;
  const result = analyzeFunction("export {};", use.replace(", b: req.query.q && true", ""));
  expect(result.routes[0]?.steps).toMatchObject([
    { body: { fields: { a: { kind: "truth", condition: { kind: "equals", to: "1" } } } } },
  ]);
  // In JavaScript, this gives the text of q when it is empty.
  expect(summarize(analyzeFunction("export {};", use))).toEqual([
    "unsupported-response-body app.ts:4",
  ]);
});
