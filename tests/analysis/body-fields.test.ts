import { describe, expect, it } from "vitest";
import { findInputs } from "../../src/models/index.js";
import { analyzeApp, analyzeFiles } from "./analyze-source.js";

/** What is known of the body of each converted route, such as `name: text|missing`. */
function readBodies({ routes, diagnostics }: ReturnType<typeof analyzeFiles>) {
  expect(diagnostics).toEqual([]);
  return routes.map(({ steps }) => {
    const [body] = findInputs(steps).filter(({ from }) => from === "body");
    return body?.record?.fields.map(({ name, can }) => `${name}: ${can.join("|")}`);
  });
}

const LIST = `const list = [{ id: 1, name: "Sara", age: 20, note: null }, { id: 2, name: "Omar", age: 5, note: null }];`;

/** The body of a handler on line 5. */
function readHandler(code: string, more = "") {
  return readBodies(
    analyzeApp(
      `${LIST}\napp.use(express.json());\napp.post("/a/:id", (req, res) => { ${code} });\n${more}`,
    ),
  )[0];
}

describe("the fields of a body", () => {
  it.each([
    ["a check", `if (typeof req.body.a !== "string") return res.json(1); res.json(2);`, "text"],
    ["a check for a number", `res.json([typeof req.body.a === "number"]);`, "number"],
    ["a check for an answer", `res.json([typeof req.body.a === "boolean"]);`, "boolean"],
    ["a comparison with a text", `res.json([req.body.a === "x"]);`, "text"],
    ["a comparison with a number", `res.json([5 === req.body.a]);`, "number"],
    ["a comparison with true", `res.json([req.body.a === true]);`, "boolean"],
    ["a comparison with a value of the path", `res.json([req.body.a === req.params.id]);`, "text"],
    ["a list", `list.push({ id: 3, name: req.body.a, age: 1, note: null }); res.json(1);`, "text"],
    [
      "a change of an item",
      `const s = list.find((s) => s.id === 1); if (!s) return res.json(1); s.age = req.body.a; res.json(1);`,
      "number",
    ],
    ["a search", `res.json([list.some((s) => s.age === req.body.a)]);`, "number"],
    ["a taken name", `const { a: b } = req.body; res.json([b, b === "x"]);`, "text"],
    ["a constant for the body", `const data = req.body; res.json([data.a === "x"]);`, "text"],
    ["a function", `res.json([f(req.body.a)]); `, "text"],
    ["a function that gets the body", `res.json([g(req.body)]);`, "text"],
    ["a function that gets the request", `res.json([h(req)]);`, "text"],
    ["the result of a function", `res.json([i(req) === "x"]);`, "text"],
  ])("have the type that %s shows", (_name, code, kind) => {
    const more = `const f = (value) => value === "x";
const g = (body) => { const { a } = body; return f(a); };
const h = (r) => typeof r.body.a === "string";
const i = (r) => r.body.a;`;
    expect(readHandler(code, more)).toEqual([`a: ${kind}|missing`]);
  });

  it("stand in the order of the code", () => {
    const code = `const { b, a } = req.body; res.json([a === 1, b === "x", req.body.c === true]);`;
    expect(readHandler(code)).toEqual([
      "b: text|missing",
      "a: number|missing",
      "c: boolean|missing",
    ]);
  });

  it.each([
    ["nothing shows a type", `res.json([req.body.a]);`],
    ["only one of the types is known", `res.json([req.body.a === "x", req.body.b]);`],
    ["a condition only asks for any value", `if (!req.body.a) return res.json(1); res.json(2);`],
    ["two types are asked", `res.json([req.body.a === "x", req.body.a === 5]);`],
    ["two fields are compared", `res.json([req.body.a === req.body.b]);`],
    ["null is asked", `res.json([req.body.a === "x", req.body.a === null]);`],
    ["the whole body is sent", `res.json([req.body.a === "x", req.body]);`],
    [
      "the body itself is asked",
      `if (!req.body) return res.json(1); res.json([req.body.a === "x"]);`,
    ],
    ["a function sends the whole body", `res.json([req.body.a === "x", f(req.body)]);`],
    ["a function gives the body back", `const b = f(req.body); res.json([b.a === "x"]);`],
    ["the body may be missing", `res.json([req.body?.a === "x"]);`],
    ["the body of a function may be missing", `res.json([req.body.a === "x", h(req.body)]);`],
    ["a field has fields", `res.json([req.body.a.b === "x"]);`],
    ["a function reads a field of a field", `res.json([req.body.a === "x", g(req.body.a)]);`],
    [
      "the list holds null only",
      `list.push({ id: 1, name: "a", age: 1, note: req.body.a }); res.json(1);`,
    ],
  ])("stay open when %s", (_name, code) => {
    const more = `const f = (value) => value;\nconst g = (value) => value?.b;\nconst h = (data) => data?.a;`;
    expect(readHandler(code, more)).toBeUndefined();
  });

  it("stay open when a middleware of the app reads the body", () => {
    const app = `app.use(express.json());
app.use((req, res, next) => { if (req.body.key === "x") return res.json(1); next(); });
app.post("/a", (req, res) => res.json([req.body.name === "x"]));
app.post("/b", check, (req, res) => res.json(1));
function check(req, res, next) { if (req.body.key === "x") return res.json(1); next(); }`;
    expect(readBodies(analyzeApp(app))).toEqual([["name: text|missing"], ["key: text|missing"]]);
    const shared = app.replace(/app\.use\(\(req.*\n/, "app.use(check);\n");
    expect(readBodies(analyzeApp(shared))).toEqual([["name: text|missing"], undefined]);
  });

  it("are the same for routes that give their bodies to one function", () => {
    const { routes, diagnostics } = analyzeApp(
      `app.use(express.json());
app.post("/a", check, (req, res) => res.json([req.body.name]));
app.put("/a", check, (req, res) => res.json([req.body.age === 5]));
app.post("/b", (req, res) => res.json([isNew(req.body)]));
app.put("/b", (req, res) => res.json([isNew(req.body), req.body.b === 1]));
app.post("/c", same);
app.put("/c", same);
app.post("/d", (req, res) => res.json([req.body.d === 1]));
function check(req, res, next) { if (typeof req.body.name !== "string") return res.json(1); next(); }
const isNew = (data) => data.state === "new";
const same = (req, res) => res.json([req.body.c === 1]);`.replace(
        /^(app\.post\("\/a"[^]*)(const same.*)$/m,
        "$2\n$1",
      ),
    );
    expect(diagnostics).toEqual([]);
    const records = routes.map(
      ({ steps }) => findInputs(steps).find(({ record }) => record)?.record,
    );
    expect(records.map((record) => record?.name)).toEqual([
      ...["POST /a", "POST /a", "POST /b", "POST /b", "POST /c", "POST /c", "POST /d"],
    ]);
    expect(records[1]?.fields.map(({ name }) => name).sort()).toEqual(["age", "name"]);
    expect(records[6]?.source).toEqual({ file: "app.ts", line: 11 });
  });

  it("stay open when they would make a route unreadable", () => {
    // A number that can be missing has no fixed text form.
    const code = "res.json([req.body.a === 5, `${req.body.a}`]);";
    const more = `app.post("/b", (req, res) => res.json([req.body.b === 5]));`;
    const app = `app.use(express.json());\napp.post("/a", (req, res) => { ${code} });\n${more}`;
    expect(readBodies(analyzeApp(app))).toEqual([undefined, ["b: number|missing"]]);
  });

  it("leave a function alone that calls itself with its own result", () => {
    const more = `const f = (value) => { if (value === "x") return "y"; return value; };`;
    expect(readHandler(`res.json([f(f(req.body.a))]);`, more)).toEqual(["a: text|missing"]);
  });
});

describe("a check of a field", () => {
  const record = { name: "POST /a/{id}", fields: [{ name: "age" }] };

  it("counts for each later use, with and without a constant", () => {
    const { routes } = analyzeApp(`app.use(express.json());
app.post("/a/:id", (req, res) => {
  if (typeof req.body.age !== "number") return res.status(400).json(1);
  const { age } = req.body;
  res.json([req.body.age, age]);
});`);
    const known = { can: ["number"], declared: ["number", "missing"] };
    const read = { kind: "property", of: { from: "body", record }, name: "age", ...known };
    expect(routes[0]?.steps).toMatchObject([
      { kind: "decide", condition: { condition: { input: { can: ["number", "missing"] } } } },
      { kind: "keep", name: "age", value: read },
      { body: { items: [read, { kind: "named", can: ["number"] }] } },
    ]);
  });

  it("does not count behind its own branch", () => {
    const { routes } = analyzeApp(`app.use(express.json());
app.post("/a/:id", (req, res) => {
  if (typeof req.body.age === "number") res.json([req.body.age]); else res.json([req.body.age]);
});`);
    expect(routes[0]?.steps).toMatchObject([
      {
        then: [{ body: { items: [{ can: ["number"] }] } }],
        otherwise: [{ body: { items: [{ can: ["number", "missing"] }] } }],
      },
    ]);
  });
});
