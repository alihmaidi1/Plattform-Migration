import { describe, expect, it } from "vitest";
import { findCounters, findLists } from "../../src/models/index.js";
import { analyzeFiles } from "./analyze-source.js";

const DATA = `export let list = [{ id: 1, name: "Sara" }, { id: 2, name: "Omar" }];
export const other = [{ id: 1 }];
export const added: Item[] = [];
export let nextId = list.length + 1;
export const getNext = () => nextId++;
export const removeAt = (index: number) => { list.splice(index, 1); };
export const clear = (name) => { list = list.filter((s) => s.name !== name); };`;

/** Analyzes a handler body that starts on line 7 and can use the names of data.ts and `req`. */
function analyzeBody(body: string, { data = DATA, more = "" } = {}) {
  const app = `import express from "express";
import { list, other, added, nextId, getNext, removeAt, clear } from "./data";
const app = express();
let count = 0;
app.use(express.json());
app.post("/a/:id", (req, res) => {
${body}
});
${more}`;
  return analyzeFiles({ "app.ts": app, "data.ts": data });
}

const SEND = "\nres.json([1]);";

/** The steps of a handler that must be converted, without the response at the end. */
function readSteps(body: string) {
  const { routes, diagnostics } = analyzeBody(body + SEND);
  expect(diagnostics).toEqual([]);
  return routes[0]?.steps.slice(0, -1) ?? [];
}

/** The fields of a list, after the routes have written into it. */
function readFields(body: string, { name = "list", more = "" } = {}) {
  const { routes, diagnostics } = analyzeBody(body + SEND, { more });
  expect(diagnostics).toEqual([]);
  const lists = findLists(routes.flatMap(({ steps }) => steps));
  return lists.find((list) => list.name === name)?.fields;
}

const stored = { kind: "stored", list: { name: "list" } };
const id = { kind: "conversion" };
const FIND = "const s = list.find((s) => s.id === Number(req.params.id));";
const INDEX = "const index = list.findIndex((s) => s.id === Number(req.params.id));";

describe("a change", () => {
  it("adds a new item at the end", () => {
    const [step] = readSteps(`list.push({ id: list.length + 1, name: "x" });`);
    expect(step).toMatchObject({
      kind: "add",
      to: stored,
      item: {
        kind: "new-item",
        fields: {
          id: { kind: "sum", of: { kind: "count", of: stored }, add: 1 },
          name: { kind: "literal", value: "x" },
        },
      },
    });
  });

  it("adds an item that has a name", () => {
    expect(readSteps(`const s = { id: 3, name: "x" };\nlist.push(s);`)).toMatchObject([
      { kind: "keep", name: "s", value: { kind: "new-item" } },
      { kind: "add", item: { kind: "named", name: "s", can: ["item"] } },
    ]);
  });

  it("adds to the result of a filter, which is a list of its own", () => {
    const code = `const found = list.filter((s) => s.id === 1); found.push({ id: 3, name: "x" });`;
    expect(readSteps(code)).toMatchObject([
      { kind: "keep" },
      { kind: "add", to: { kind: "named", name: "found" }, item: { kind: "new-item" } },
    ]);
  });

  it("takes an item out", () => {
    const taken = { kind: "take", in: stored, index: id };
    const place = "Number(req.params.id)";
    expect(readSteps(`list.splice(${place}, 1);`)).toMatchObject([{ kind: "run", value: taken }]);
    for (const code of [
      `const s = list.splice(${place}, 1)[0];`,
      `const [s] = list.splice(${place}, 1);`,
    ]) {
      expect(readSteps(code)).toMatchObject([{ kind: "keep", name: "s", value: taken }]);
    }
  });

  it("gives a field another value", () => {
    expect(readSteps(`${FIND} s.name = "x";`)[1]).toMatchObject({
      kind: "set",
      of: { kind: "named", name: "s", can: ["item", "missing"] },
      name: "name",
      value: { kind: "literal", value: "x" },
      can: ["text"],
    });
  });

  it("puts an item at the place of another", () => {
    expect(readSteps(`${INDEX} list[index] = { id: 1, name: "x" };`)[1]).toMatchObject({
      kind: "put",
      in: stored,
      index: { kind: "named", name: "index" },
      item: { kind: "new-item" },
    });
  });

  it("can be in a function, which may give nothing", () => {
    expect(readSteps(`removeAt(list.length);`)).toMatchObject([
      { kind: "run", value: { kind: "call", function: { name: "removeAt" } } },
    ]);
    const [step] = readSteps(`clear("x");`);
    expect(step).toMatchObject({
      value: { function: { steps: [{ kind: "replace", by: { kind: "search" } }, {}] } },
    });
  });

  it.each([
    ["a sort", `list.sort();`],
    ["a removal of the last item", `list.pop();`],
    ["two items", `list.push({ id: 3, name: "x" }, { id: 4, name: "y" });`],
    ["fields that nobody knows", `list.push({ id: 3, ...req.body });`],
    ["the body as an item", `list.push(req.body);`],
    ["a computed field", `list.push({ [req.params.id]: 1 });`],
    ["a repeated field", `list.push({ id: 1, id: 2, name: "x" });`],
    ["a clock", `list.push({ id: Date.now(), name: "x" });`],
    ["an item as a field", `${FIND} if (s) list.push({ id: 3, name: s });`],
    ["an item that can be missing", `${FIND} list.push(s);`],
    ["an item of another list", `const s = { id: 3 }; other.push(s); list.push(s);`],
    ["several removals", `list.splice(list.length, 2);`],
    ["an insertion", `list.splice(list.length, 1, { id: 1 });`],
    ["a text as the place", `list.splice(req.params.id, 1);`],
    ["a place that no search gave", `list[list.length] = { id: 3, name: "x" };`],
    [
      "a place in another list",
      `const index = other.findIndex((s) => s.id === 1); list[index] = { id: 3, name: "x" };`,
    ],
    ["a new length", `list.length = 0;`],
    ["an imported name", `list = list.filter((s) => s.id === 1);`],
    ["an optional call", `list?.push({ id: 3, name: "x" });`],
    ["another step for a number", `count += 2;`],
    ["a number that counts down", `count--;`],
    ["a step for a whole list", `list += 1;`],
    ["another operator", `if (req.query.q) other[0] ??= { id: 3 };`],
    ["an imported number", `nextId++;`],
    ["an imported number in the other form", `nextId += 1;`],
    ["an item that is used as a list", `${FIND} if (s) s.push({ id: 3 });`],
    ["the body as a list", `req.body.splice(0, 1);`],
    ["the second item that is taken out", `const [, b] = list.splice(list.length, 1);`],
    ["two items that are taken out", `const [a, b] = list.splice(list.length, 1);`],
    ["a default for the item", `const [a = 1] = list.splice(list.length, 1);`],
    ["the rest of the items", `const [...a] = list.splice(list.length, 1);`],
    ["a change inside a search", `list.filter((s) => getNext() === s.id);`],
    ["a field that only then can be missing", `res.json({ next: getNext(), q: req.query.q });`],
  ])("such as %s is reported", (_name, code) => {
    const { routes, diagnostics } = analyzeBody(code + (code.startsWith("res.") ? "" : SEND));
    expect(routes).toEqual([]);
    expect(diagnostics).toMatchObject([{ source: { file: "app.ts", line: 7 } }]);
  });

  it("is reported when it gives a constant another value", () => {
    const more = `const fixed = [{ id: 1 }];
app.delete("/a", (req, res) => { fixed = fixed.filter((s) => s.id === 2); res.json(1); });`;
    expect(analyzeBody("res.json(1);", { more }).diagnostics).toMatchObject([
      { code: "unsupported-list", source: { line: 10 } },
    ]);
  });
});

describe("a field", () => {
  it("can be everything that the routes write into it", () => {
    const more = `app.put("/b", (req, res) => {
  const s = list.find((s) => s.id === 1);
  if (!s) return res.status(404).json(1);
  s.phone = "1";
  res.json(s);
});`;
    const body = `if (!req.body) return res.json(1); list.push({ id: 3, name: req.body.name });`;
    expect(readFields(body, { more })).toEqual([
      { name: "id", can: ["number"] },
      { name: "name", can: ["json"] },
      { name: "phone", can: ["missing", "text"] },
    ]);
  });

  it("keeps its type when a body with known fields is written into it", () => {
    expect(readFields(`list.push({ id: 3, name: req.body.name });`)).toEqual([
      { name: "id", can: ["number"] },
      { name: "name", can: ["text", "missing"] },
    ]);
  });

  it("has the type that a check has found", () => {
    const body = `const { name } = req.body;
if (typeof name !== "string") return res.status(400).json(1);
list.push({ id: 3, name });`;
    expect(readFields(body)).toMatchObject([{ can: ["number"] }, { can: ["text"] }]);
  });

  it("says when it may be NaN", () => {
    const body = `list.push({ id: Number(req.params.id), name: "x" });`;
    expect(readFields(body)?.[0]).toEqual({ name: "id", can: ["number"], mayBeNaN: true });
  });

  it("of a list without items comes from the items that are added", () => {
    const more = `app.get("/added", (req, res) => res.json(added));`;
    expect(readFields(`added.push({ id: 1, at: null });`, { name: "added", more })).toEqual([
      { name: "id", can: ["number"] },
      { name: "at", can: ["null"] },
    ]);
  });

  it("that is null or missing is reported", () => {
    const { diagnostics } = analyzeBody(`list.push({ id: 3, name: null, at: null });${SEND}`);
    expect(diagnostics).toMatchObject([{ code: "unsupported-list", cause: { file: "data.ts" } }]);
  });
});

describe("a counter", () => {
  it("starts with the number of the source, and is counted up", () => {
    const { routes, diagnostics } = analyzeBody(`res.json([getNext(), ++count, count]);`);
    expect(diagnostics).toEqual([]);
    const steps = routes.flatMap((route) => route.steps);
    expect(findCounters(steps)).toMatchObject([
      { name: "count", start: 0, source: { file: "app.ts", line: 4 } },
      { name: "nextId", start: 3, source: { file: "data.ts", line: 4 } },
    ]);
    expect(steps).toMatchObject([
      {
        body: { items: [{ kind: "call" }, { kind: "next", gives: "after" }, { kind: "counter" }] },
      },
    ]);
  });

  it("can start with a number in front of the length", () => {
    const data = DATA.replace("list.length + 1", "1 + list.length");
    const { routes } = analyzeBody(`res.json([getNext()]);`, { data });
    expect(findCounters(routes.flatMap(({ steps }) => steps))).toMatchObject([{ start: 3 }]);
  });

  it.each([`count++;`, `++count;`, `count += 1;`])("can be counted by %s", (code) => {
    expect(readSteps(code)).toMatchObject([{ kind: "run", value: { kind: "next" } }]);
  });

  it.each([
    ["another value", `count = 5;`],
    ["a use that may change it", `setInterval(() => { count += 1; }, 5);`],
  ])("is reported with %s outside of the routes", (_name, more) => {
    expect(analyzeBody(`res.json([count]);`, { more }).diagnostics).toMatchObject([
      { code: "unsupported-list", cause: { file: "app.ts", line: 9 } },
    ]);
  });

  it("is reported when the list behind its start changes before the first request", () => {
    const data = `${DATA}\nlist.pop();`;
    expect(analyzeBody(`res.json([getNext()]);`, { data }).routes).toEqual([]);
  });
});

describe("a constant", () => {
  it("is worked out before a later change", () => {
    const steps = readSteps(
      `const all = { total: list.length };\nconst isFull = list.length === 2;\nlist.push({ id: 3, name: "x" });`,
    );
    expect(steps).toMatchObject([
      { kind: "keep", name: "all" },
      { kind: "keep", name: "isFull" },
      { kind: "add" },
    ]);
  });

  it.each(["{ name: nameOf(s) }", "[rename(s)]", 'nameOf(s) === "x"'])(
    "is worked out at its place when a function reads the item in %s",
    (code) => {
      const more = `const nameOf = (s) => s.name;
const rename = (s) => { s.name = "x"; return 1; };`;
      const body = `${FIND} if (!s) return res.json([2]);\nconst before = ${code}; s.name = "y";`;
      const { routes, diagnostics } = analyzeBody(body + SEND, { more });
      expect(diagnostics).toEqual([]);
      expect(routes[0]?.steps[2]).toMatchObject({ kind: "keep", name: "before" });
    },
  );

  it("can hold a place that is worked out", () => {
    expect(
      readSteps(`const place = Number(req.params.id) - 1; list.splice(place, 1);`),
    ).toMatchObject([{ kind: "keep", value: { kind: "sum" } }, { kind: "run" }]);
  });

  it("is reported when it is no answer and depends on a list", () => {
    const code = `${FIND}\nconst isKnown = s && s.name;\nif (isKnown) return res.json([2]);`;
    expect(analyzeBody(code + SEND).routes).toEqual([]);
  });
});

describe("a response without a body", () => {
  it.each([`res.status(204).send()`, `res.status(204).end()`, `res.sendStatus(204)`])(
    "is read from %s",
    (code) => {
      expect(analyzeBody(`${code};`).routes[0]?.steps).toEqual([
        { kind: "respond", status: 204, body: { kind: "nothing" } },
      ]);
    },
  );

  it.each([
    `res.status(404).send()`,
    `res.sendStatus(200)`,
    `res.end()`,
    `res.status(204).send(1)`,
  ])("is reported for %s", (code) => {
    expect(analyzeBody(`${code};`).routes).toEqual([]);
  });
});
