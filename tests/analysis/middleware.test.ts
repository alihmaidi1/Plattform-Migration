import { describe, expect, it } from "vitest";
import { analyzeApp, analyzeFiles, summarize } from "./analyze-source.js";

const about = `app.get("/about", (req, res) => res.json(1));`;
const check = `const check = (req, res, next) => { if (!req.query.key) return res.status(401).json("key"); next(); };`;

/** Which functions each converted route asks, in their order. */
function readAsked({ routes }: ReturnType<typeof analyzeApp>) {
  return routes.map(({ path, steps }) => [
    path,
    ...steps.flatMap((step) => (step.kind === "ask" ? [step.call.function.name] : [])),
  ]);
}

function readPlaces({ middleware = [] }: ReturnType<typeof analyzeApp>) {
  return middleware.map(({ path, runs, calls, source }) => ({
    path,
    runs,
    names: calls.map((call) => call.function.name),
    line: source.line,
  }));
}

describe("functions before the handler of a route", () => {
  it("reads one that answers or lets the request go on", () => {
    const result = analyzeApp(`${check}\napp.get("/a", check, (req, res) => res.json(1));`);
    expect(result.diagnostics).toEqual([]);
    const [ask] = result.routes[0]?.steps ?? [];
    expect(ask).toMatchObject({ kind: "ask", call: { function: { givesAnswers: true } } });
    expect(ask?.kind === "ask" && ask.call.function.steps).toEqual([
      {
        kind: "decide",
        condition: {
          kind: "not",
          condition: { kind: "filled", input: { kind: "input", from: "query", name: "key" } },
        },
        then: [{ kind: "respond", status: 401, body: { kind: "literal", value: "key" } }],
        otherwise: [],
      },
      { kind: "pass" },
    ]);
  });

  it("reads several, inline and from another file", () => {
    const result = analyzeFiles({
      "app.ts": `import express from "express";
import { checkId } from "./checks";
const app = express();
app.get("/a/:id", checkId, (req, res, next) => next(), (req, res) => res.json(1));
app.put("/b/:id", checkId, (req, res, next) => { return next(); }, (req, res) => res.json(1));`,
      "checks.ts": `// Only numbers.
export function checkId(req, res, next) {
  if (Number.isNaN(Number(req.params.id))) { res.status(400).json(null); return; }
  next();
  return;
}`,
    });
    expect(result.diagnostics).toEqual([]);
    expect(readAsked(result)).toEqual([
      ["/a/{id}", "checkId", "middleware#2"],
      ["/b/{id}", "checkId", "middleware#3"],
    ]);
    const [ask] = result.routes[0]?.steps ?? [];
    expect(ask?.kind === "ask" && ask.call.function).toMatchObject({
      source: { file: "checks.ts", line: 2 },
      comments: ["Only numbers."],
    });
  });

  it.each([
    ["an error for next", `(req, res, next) => next(new Error("x"))`],
    ["the next route", `(req, res, next) => next("route")`],
    ["code after next", `(req, res, next) => { next(); res.json(1); }`],
    ["a way without an answer", `(req, res, next) => { if (req.query.a) next(); }`],
    ["an answer and next", `(req, res, next) => { if (req.query.a) res.json(1); next(); }`],
    ["a new field of the request", `(req, res, next) => { req.user = 1; next(); }`],
    ["a changed response", `(req, res, next) => { res.set("a", "b"); next(); }`],
    ["a stored next", `(req, res, next) => { const go = next; go(); }`],
    ["a function for errors", `(error, req, res, next) => next()`],
    ["a list of functions", `[(req, res, next) => next()]`],
    ["a function that makes one", `requireRole("admin")`],
    ["the reader of the body", `express.json()`],
  ])("reports %s", (_name, middleware) => {
    const result = analyzeApp(`app.get("/a", ${middleware}, (req, res) => res.json(1));`);
    expect(result.routes).toEqual([]);
    expect(summarize(result)).toEqual(["unsupported-route-handler app.ts:3"]);
  });

  it("reports next in the handler, which would go on to other routes", () => {
    const result = analyzeApp(`app.get("/a", (req, res, next) => next());`);
    expect(summarize(result)).toEqual(["unsupported-route-handler app.ts:3"]);
  });

  it("reports a function that reads a value the path does not have", () => {
    const result = analyzeApp(
      `const check = (req, res, next) => { if (req.params.id === "0") return res.json(0); next(); };
app.get("/a/:id", check, (req, res) => res.json(1));
app.get("/b/:key", check, (req, res) => res.json(1));`,
    );
    expect(readAsked(result)).toEqual([["/a/{id}", "check"]]);
    expect(summarize(result)).toEqual(["unsupported-route-handler app.ts:5"]);
  });
});

describe("app.use with functions of the project", () => {
  it("runs before the routes when it stands above them", () => {
    const result = analyzeApp(`${check}
// Everybody needs a key.
app.use(check, (req, res, next) => next()); // behind
app.use("/Admin/", check);
${about}`);
    expect(result.diagnostics).toEqual([]);
    expect(readPlaces(result)).toEqual([
      { path: "/", runs: "before-routes", names: ["check", "middleware#2"], line: 5 },
      { path: "/Admin", runs: "before-routes", names: ["check"], line: 6 },
    ]);
    expect(result.middleware?.[0]).toMatchObject({
      comments: ["Everybody needs a key."],
      lostComments: [{ file: "app.ts", line: 5 }],
    });
    expect(readAsked(result)).toEqual([["/about"]]);
  });

  it("belongs to the later routes that it covers when it stands between routes", () => {
    const result = analyzeApp(`${check}
${about}
app.use("/admin", check);
app.get("/admin/:id", (req, res) => res.json(1));
app.get("/free", (req, res) => res.json(1));
app.use((req, res) => res.status(404).json("none"));`);
    expect(result.diagnostics).toEqual([]);
    expect(readAsked(result)).toEqual([["/about"], ["/admin/{id}", "check"], ["/free"]]);
    expect(readPlaces(result).map(({ runs }) => runs)).toEqual(["without-route", "without-route"]);
  });

  it("asks the functions of the app before those of the route", () => {
    const result = analyzeApp(`${check}
${about}
app.use(check);
app.get("/b", (req, res, next) => next(), (req, res) => res.json(1));`);
    expect(readAsked(result)[1]).toEqual(["/b", "check", "middleware#2"]);
  });

  it("tells whether it stands above the reader of the body", () => {
    const result = analyzeApp(`${check}\napp.use(check);\napp.use(express.json());
app.use((req, res, next) => { if (!req.body) return res.json(0); next(); });\n${about}`);
    expect(result.diagnostics).toEqual([]);
    expect(readPlaces(result).map(({ runs }) => runs)).toEqual(["before-body", "before-routes"]);
  });

  it("reports one that needs the body above its reader", () => {
    const result =
      analyzeApp(`app.use((req, res, next) => { if (!req.body) return res.json(0); next(); });
app.use(express.json());\n${about}`);
    expect(summarize(result)).toEqual([
      "unsupported-request-body app.ts:3",
      "affected-route app.ts:5",
    ]);
  });

  it("reports one between routes that covers only a part of a later one", () => {
    const result = analyzeApp(`${check}\n${about}\napp.use("/students/top", check);
app.get("/students/:id", (req, res) => res.json(1));`);
    expect(readAsked(result)).toEqual([["/about"]]);
    expect(summarize(result)).toEqual([
      "unsupported-middleware app.ts:5",
      "affected-route app.ts:6",
    ]);
  });

  it.each([
    ["a package", `app.use(cors());`],
    ["no function", `app.use("/a");`],
    ["a path with a parameter", `app.use("/:id", (req, res, next) => next());`],
    ["a pattern", `app.use("/a*", (req, res, next) => next());`],
    ["a computed path", "app.use(`/${name}`, (req, res, next) => next());"],
    ["a condition", `if (secure) app.use((req, res, next) => next());`],
    ["one function that is not converted", `app.use((req, res, next) => next(), helmet());`],
    [
      "a value of the path",
      `app.use((req, res, next) => { if (!req.params.id) next(); else next(); });`,
    ],
    ["a function for errors", `app.use((error, req, res, next) => res.status(500).json("x"));`],
    [
      "code that is not converted",
      `app.use((req, res, next) => { console.log(req.url); next(); });`,
    ],
  ])("reports %s, and no route below", (_name, statement) => {
    const result = analyzeApp(`${statement}\napp.get("/a", (req, res) => res.json(1));`);
    expect(result).toMatchObject({ routes: [] });
    expect(result.middleware).toBeUndefined();
    expect(summarize(result)).toEqual([
      "unsupported-middleware app.ts:3",
      "affected-route app.ts:4",
    ]);
  });

  it("is reported behind unsupported code that covers its whole folder", () => {
    const result = analyzeApp(`${about}
app.use("/secret", passport.initialize());
app.use("/secret/top", (req, res) => res.json("secret"));
app.use((req, res) => res.status(404).json("none"));`);
    expect(readPlaces(result)).toMatchObject([{ path: "/", line: 6 }]);
    expect(summarize(result)).toEqual([
      "unsupported-middleware app.ts:4",
      "unsupported-middleware app.ts:5",
    ]);
  });

  it.each([
    ["a function that gets the app", `registerRoutes(app);`],
    ["a pattern route", `app.all("*", requireLogin);`],
    ["a route with a pattern for one method", `app.get("/*path", requireLogin);`],
    ["a chained call", `app.get("/b", (req, res) => res.json(1)).use(requireLogin);`],
  ])("is reported behind %s, and stops the routes below it", (_name, statement) => {
    const result = analyzeApp(`${about}
${statement}
app.use((req, res, next) => next());
app.post("/c", (req, res) => res.json(1));`);
    expect(result.middleware).toBeUndefined();
    expect(readAsked(result).map(([path]) => path)).not.toContain("/c");
    expect(summarize(result)).toContain("unsupported-middleware app.ts:5");
    expect(summarize(result)).toContain("affected-route app.ts:6");
  });

  it("stays behind a single route that is not converted", () => {
    const result = analyzeApp(`app.get("/", (req, res) => res.send("hi"));
app.use((req, res, next) => next());\n${about}`);
    expect(readPlaces(result)).toHaveLength(1);
    expect(readAsked(result)).toHaveLength(1);
  });

  it("reports one that needs the body when nothing reads it", () => {
    const result = analyzeApp(
      `app.use((req, res, next) => { if (!req.body) return res.json(0); next(); });`,
    );
    expect(summarize(result)).toEqual(["unsupported-request-body app.ts:3"]);
  });

  it("points to the code in another file", () => {
    const { diagnostics } = analyzeFiles({
      "app.ts": `import express from "express";\nimport { log } from "./log";\nconst app = express();\napp.use(log);`,
      "log.ts": `export function log(req, res, next) {\n  console.log(req.url);\n  next();\n}`,
    });
    expect(diagnostics).toMatchObject([
      {
        code: "unsupported-middleware",
        source: { file: "app.ts", line: 4 },
        cause: { file: "log.ts", line: 2 },
      },
    ]);
  });

  it("reports it with every route when the project has two apps", () => {
    const result = analyzeApp(`const other = express();\n${check}\napp.use(check);\n${about}`);
    expect(result.routes).toEqual([]);
    expect(result.middleware).toBeUndefined();
    expect(summarize(result)).toEqual([
      "unsupported-multiple-apps app.ts:5",
      "unsupported-multiple-apps app.ts:6",
    ]);
  });
});
