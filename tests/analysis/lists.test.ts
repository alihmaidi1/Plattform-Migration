import { describe, expect, it } from "vitest";
import { findLists } from "../../src/models/index.js";
import { analyzeFiles, summarize } from "./analyze-source.js";

const ITEMS = `{ id: 1, name: "Sara", age: 20, email: "a" }, { id: 2, name: "Omar", age: 17 }`;
const DATA = `export const list: Student[] = [${ITEMS}];`;

/** Analyzes a handler body that starts on line 5 and can use `list` of data.ts and `req`. */
function analyzeBody(body: string, { data = DATA, more = "", files = {} } = {}) {
  const app = `import express from "express";
import { list } from "./data";
const app = express();
app.get("/a/:id", (req, res) => {
${body}
});
${more}`;
  return analyzeFiles({ "app.ts": app, "data.ts": data, ...files });
}

/** The model of `list` in a file that holds only this code. */
function readData(data: string) {
  const { routes, diagnostics } = analyzeBody("res.json(list);", { data });
  expect(diagnostics).toEqual([]);
  return findLists(routes.flatMap(({ steps }) => steps))[0];
}

/** The place and cause of every problem, such as `unsupported-list app.ts:5 data.ts:1`. */
function summarizeCauses(result: ReturnType<typeof analyzeFiles>) {
  return summarize(result).map((text, index) => {
    const cause = result.diagnostics[index]?.cause;
    return cause ? `${text} ${cause.file}:${String(cause.line)}` : text;
  });
}

describe("a list", () => {
  it("holds its items, and says what each field can be", () => {
    expect(readData(`// All students.\n${DATA}`)).toEqual({
      name: "list",
      itemName: "Student",
      fields: [
        { name: "id", can: ["number"] },
        { name: "name", can: ["text"] },
        { name: "age", can: ["number"] },
        { name: "email", can: ["text", "missing"] },
      ],
      items: [
        { id: 1, name: "Sara", age: 20, email: "a" },
        { id: 2, name: "Omar", age: 17 },
      ],
      source: { file: "data.ts", line: 2 },
      comments: ["All students."],
      lostComments: [],
    });
  });

  it("can hold nested values and values of several types", () => {
    const list = readData(
      `export let list = [{ "a-b": [1, { c: null }], d: -1 }, { "a-b": [], d: "x" }] as const;`,
    );
    expect(list).toMatchObject({
      itemName: undefined,
      fields: [
        { name: "a-b", can: ["object"] },
        { name: "d", can: ["number", "text"] },
      ],
      items: [
        { "a-b": [1, { c: null }], d: -1 },
        { "a-b": [], d: "x" },
      ],
    });
  });

  it.each([
    ["Array<Student>", "Student"],
    ["(Student | undefined)[]", undefined],
    ["any", undefined],
    ["{ id: number }[]", undefined],
  ])("of the type %s has items with the name %s", (type, name) => {
    expect(readData(`export const list: ${type} = [{ id: 1 }];`)?.itemName).toBe(name);
  });

  it("reports a comment that is not copied", () => {
    const list = readData(`export const list = [\n  // The first.\n  { id: 1 },\n];`);
    expect(list?.lostComments).toEqual([{ file: "data.ts", line: 2 }]);
  });

  it.each([
    ["is empty", `export const list: Student[] = [];`],
    ["holds a value that code works out", `export const list = [{ id: 1, at: Date.now() }];`],
    ["holds a name", `const id = 1;\nexport const list = [{ id }];`],
    ["holds a spread", `const a = {};\nexport const list = [{ ...a, id: 1 }];`],
    ["holds a computed name", `export const list = [{ ["id"]: 1 }];`],
    ["holds a prototype", `export const list = [{ "__proto__": null }];`],
    ["holds other lists", `const a = [];\nexport const list = [{ id: 1 }, ...a];`],
    ["holds texts as well", `export const list = [{ id: 1 }, "x"];`],
    ["has a gap", `export const list = [{ id: 1 }, , { id: 2 }];`],
    ["has a field that is null or missing", `export const list = [{ a: null }, {}];`],
  ])("is reported when it %s", (_name, data) => {
    const result = analyzeBody("res.json(list);", { data });
    expect(result.routes).toEqual([]);
    const line = String(data.split("\n").length);
    expect(summarizeCauses(result)).toEqual([`unsupported-list app.ts:5 data.ts:${line}`]);
  });

  it.each([
    ["a statement", `list.push({ id: 3 });`],
    ["a function that is called", `function seed() {\n list.length = 0; }\nseed();`],
    ["a timer", `setInterval(() => {\nlist.pop(); }, 10);`],
    ["another name for it", `const other = list;`],
    ["an export of an object", `export const all = { list };`],
    ["a class", `export class Students {\nclear() { list.length = 0; } }`],
    ["the start of the server", `app.listen(3000, () => { list.pop(); });`],
    ["a function that makes a handler", `app.get("/b", make(list));`],
    ["code that makes a handler", `app.get("/b", (() => { list.pop(); return h; })());`],
  ])("is reported when %s outside of the routes uses it", (_name, more) => {
    const result = analyzeBody("res.json(list);", { more });
    expect(result.routes).toEqual([]);
    expect(result.diagnostics[0]).toMatchObject({
      code: "unsupported-list",
      source: { file: "app.ts", line: 5 },
      cause: { file: "app.ts" },
    });
  });

  it.each([
    [
      "takes the list out of the module",
      { "b.ts": `import * as db from "./data";\nconst { list } = db;` },
    ],
    ["reads it by a text", { "b.ts": `import * as db from "./data";\ndb["list"].pop();` }],
    ["passes the module on", { "b.ts": `import * as db from "./data";\nseed(db);` }],
    [
      "passes a module with the module on",
      {
        "b.ts": `export * as db from "./data";`,
        "c.ts": `import * as all from "./b";\nseed(all);`,
      },
    ],
    ["requires the module", { "b.js": `\nconst { list } = require("./data");` }],
    [
      "imports the module later",
      { "b.ts": `export const x = 1;\nconst { list } = await import("./data");` },
    ],
  ])("is reported when code outside of the routes %s", (_name, files) => {
    const result = analyzeBody("res.json(list);", { files });
    expect(result.routes).toEqual([]);
    expect(result.diagnostics).toMatchObject([{ code: "unsupported-list", cause: { line: 2 } }]);
  });

  it.each([
    ["by its name", `import * as db from "./data";\nexport const count = () => db.list.length;`],
    ["not at all", `import * as db from "./data";\nimport("./data");\nexport { db };`],
  ])("is read when another file uses its module %s", (_name, code) => {
    expect(analyzeBody("res.json(list);", { files: { "b.ts": code } }).routes).toHaveLength(1);
  });

  it.each([
    ["another route", `app.post("/b", (req, res) => { list.push(req.body); });`],
    ["a function of another route", `const add = () => list.pop();\napp.post("/b", add);`],
    ["a function that nobody calls", `export function clear() { list.pop(); }`],
    ["a type", `export type Item = (typeof list)[number];`],
    ["an export", `export { list };`],
    ["the same name", `{ const list = [1]; list.pop(); }`],
  ])("is read when %s uses it", (_name, more) => {
    expect(analyzeBody("res.json(list);", { more }).routes).toHaveLength(1);
  });
});

/** The steps of a handler that must be converted. */
function readSteps(body: string) {
  const { routes, diagnostics } = analyzeBody(body);
  expect(diagnostics).toEqual([]);
  return routes[0]?.steps ?? [];
}

const id = { kind: "input", from: "path", name: "id" };
const stored = { kind: "stored", list: { name: "list" } };

describe("a search", () => {
  it.each([
    ["find", "first"],
    ["filter", "all"],
    ["findIndex", "position"],
    ["some", "any"],
  ])("with %s is read", (method, wanted) => {
    const [step] = readSteps(`const x = list.${method}((s) => s.id === 1); res.json([1]);`);
    expect(step).toMatchObject({
      kind: "keep",
      value: {
        kind: "search",
        wanted,
        in: stored,
        item: { name: "s", can: ["item"] },
        condition: {
          kind: "equals",
          input: { kind: "property", name: "id", can: ["number"], withoutValue: "fails" },
          to: 1,
        },
      },
    });
  });

  it.each([
    `list.filter((s) => { return s.id === Number(req.params.id); })`,
    `list.filter((s) => Number(req.params.id) === s.id)`,
  ])("can be written as %s", (code) => {
    expect(readSteps(`res.json([${code}]);`)).toMatchObject([
      {
        body: {
          items: [
            {
              kind: "search",
              condition: { kind: "equals", to: expect.anything() as unknown },
            },
          ],
        },
      },
    ]);
  });

  it.each([
    ["the place of the item", `list.filter((s, index) => s.id === 1)`],
    ["a function by its name", `list.filter(Boolean)`],
    ["an async function", `list.filter(async (s) => s.id === 1)`],
    ["a parameter with a default", `list.filter((s = {}) => s.id === 1)`],
    ["several statements", `list.filter((s) => { const x = 1; return s.id === x; })`],
    ["a calculation", `list.filter((s) => s.id + 1 === 2)`],
    ["a number as an answer", `list.filter((s) => s.id)`],
    ["a text for a number", `list.filter((s) => s.id === req.params.id)`],
    ["another type of literal", `list.filter((s) => s.id === "1")`],
    ["another method", `list.map((s) => s.id)`],
    ["a change", `list.push({ id: 3 })`],
    ["a field that no item has", `list.filter((s) => s.phone === "1")`],
    ["an item by its place", `list[0]`],
    ["the parts of an item", `list.filter(({ id }) => id === 1)`],
    ["a copy", `[...list]`],
  ])("with %s is reported", (_name, code) => {
    const result = analyzeBody(`res.json([${code}]);`);
    expect(result.routes).toEqual([]);
    expect(result.diagnostics).toMatchObject([{ source: { file: "app.ts", line: 5 } }]);
  });
});

describe("an item", () => {
  const find = `const s = list.find((s) => s.id === 1);`;

  it.each([
    `if (!s) return res.status(404).json(1);\nres.json(s);`,
    `if (s === undefined) { res.json(1); } else { res.json(s); }`,
    `if (s) { return res.json(s); }\nres.json(1);`,
    `if (s && req.params.id === "1") return res.json(s);\nres.json(1);`,
    `if (!s || req.params.id === "1") return res.json(1);\nres.json(s);`,
  ])("can be the response after a check: %s", (body) => {
    expect(analyzeBody(`${find} ${body}`).diagnostics).toEqual([]);
  });

  it.each([
    `res.json(s);`,
    `if (!s) { res.json(s); } else { res.json(1); }`,
    `if (s) { return res.json(1); }\nres.json(s);`,
    `if (s || req.params.id === "1") return res.json(s);\nres.json(1);`,
    `if (!s && req.params.id === "1") return res.json(1);\nres.json(s);`,
  ])("is reported as the response when it can be missing: %s", (body) => {
    expect(analyzeBody(`${find} ${body}`).routes).toEqual([]);
  });

  it("may be missing when a property is read", () => {
    const kinds = readSteps(`${find} res.json([s.name, s?.name]);`).at(-1);
    expect(kinds).toMatchObject({
      body: { items: [{ withoutValue: "fails" }, { withoutValue: "missing" }] },
    });
  });
});

describe("a number", () => {
  it.each([
    [`Number(req.params.id)`, "whole"],
    [`+req.params.id`, "whole"],
    [`parseInt(req.params.id, 10)`, "start"],
    [`Number.parseInt(req.params.id, 10)`, "start"],
  ])("is read from a text by %s", (code, reads) => {
    expect(readSteps(`res.json([${code}]);`)).toMatchObject([
      { body: { items: [{ kind: "conversion", of: id, reads }] } },
    ]);
  });

  it.each([`isNaN(x)`, `Number.isNaN(x)`])("is asked with %s whether it is one", (code) => {
    const steps = readSteps(`const x = Number(req.params.id); res.json([${code}]);`);
    expect(steps.at(-1)).toMatchObject({
      body: { items: [{ kind: "truth", condition: { kind: "no-number" } }] },
    });
  });

  it.each([
    ["another base", `parseInt(req.params.id, 16)`],
    ["no base, which reads 0x10 as well", `parseInt(req.params.id)`],
    ["no text", `Number()`],
    ["a number", `Number(list.length)`],
    ["another function", `parseFloat(req.params.id)`],
    ["a text that is asked", `isNaN(req.params.id)`],
    ["a sum", `list.length + 1`],
  ])("is reported with %s", (_name, code) => {
    expect(analyzeBody(`res.json([${code}]);`).routes).toEqual([]);
  });

  it("is not read by a function of the project with the name Number", () => {
    const more = `function Number(x) { return x; }`;
    const { routes } = analyzeBody(`res.json([Number(req.params.id)]);`, { more });
    expect(routes[0]?.steps).toMatchObject([
      { kind: "respond", body: { items: [{ kind: "call" }] } },
    ]);
  });
});

describe("a function", () => {
  /** Analyzes a function `f` next to the list. */
  function analyzeFunction(code: string, body: string) {
    return analyzeFiles({
      "data.ts": DATA,
      "rules.ts": `import { list } from "./data";\nexport const f = ${code};`,
      "app.ts": `import express from "express";
import { list } from "./data";
import { f } from "./rules";
const app = express();
app.get("/a/:id", (req, res) => { ${body} });`,
    });
  }

  it.each([
    [`(id) => list.find((s) => s.id === id)`, `f(Number(req.params.id))?.name`],
    [`(s) => s.name`, `f(list.find((s) => s.id === 1))`],
    [`(all) => all.length`, `f(list)`],
    [`() => { return list; }`, `f().length`],
  ])("such as %s takes and gives items", (code, use) => {
    expect(analyzeFunction(code, `res.json([${use}]);`).diagnostics).toEqual([]);
  });

  it.each([
    [
      "an item in one case and a text in another",
      `() => { if (list.length === 1) return "x"; return list; }`,
    ],
    ["a change", `() => {\nlist.pop(); return 1; }`],
  ])("that gives %s is reported", (_name, code) => {
    const result = analyzeFunction(code, `res.json([f()]);`);
    expect(result.routes).toEqual([]);
    expect(result.diagnostics).toMatchObject([
      { code: "unsupported-function", cause: { file: "rules.ts" } },
    ]);
  });

  it("without a result is not a list or a number after a check", () => {
    const body = `const e = f(req.params.id); if (e) return res.json([e.length]); res.json(1);`;
    expect(analyzeFunction(`(id) => null`, body).routes).toEqual([]);
  });

  it("that compares two values which may both be NaN is reported", () => {
    const body = `const { id } = req.params; res.json([f(Number(id), Number(id)), f(id, id)]);`;
    expect(analyzeFunction(`(a, b) => a === b`, body).routes).toEqual([]);
  });

  it("that gets an item and a text cannot read either", () => {
    const body = `const s = list.find((s) => s.id === 1); res.json([f(s), f("x")]);`;
    expect(analyzeFunction(`(x) => x.name`, body).routes).toEqual([]);
  });
});
