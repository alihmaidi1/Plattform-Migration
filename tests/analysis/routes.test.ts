import { describe, expect, it } from "vitest";
import { analyzeApp, summarize } from "./analyze-source.js";

describe("supported routes", () => {
  it.each([
    ["a block body", `(req, res) => { res.json({ a: 1 }); }`, 200],
    ["a return statement", `(req, res) => { return res.json({ a: 1 }); }`, 200],
    ["an expression body", `(req, res) => res.json({ a: 1 })`, 200],
    ["a function expression", `function (req, res) { res.json({ a: 1 }); }`, 200],
    ["an async handler", `async (req, res) => { res.json({ a: 1 }); }`, 200],
    ["another parameter name", `(_, reply) => { reply.json({ a: 1 }); }`, 200],
    ["a next parameter", `(req, res, next) => { res.json({ a: 1 }); }`, 200],
    ["a literal status", `(req, res) => { res.status(404).json({ a: 1 }); }`, 404],
  ])("reads %s", (_name, handler, status) => {
    const { parts, ...result } = analyzeApp(`app.get("/hello", ${handler});`);
    expect(parts).toHaveLength(2);
    expect(result).toEqual({
      routes: [
        {
          method: "GET",
          path: "/hello",
          steps: [{ kind: "respond", status, body: { kind: "literal", value: { a: 1 } } }],
          source: { file: "app.ts", line: 3 },
          comments: [],
          lostComments: [],
        },
      ],
      diagnostics: [],
    });
  });

  it.each([
    ["get", "GET"],
    ["post", "POST"],
    ["put", "PUT"],
    ["patch", "PATCH"],
    ["delete", "DELETE"],
  ])("reads a route of app.%s", (name, method) => {
    const result = analyzeApp(`app.${name}("/a", (req, res) => res.status(201).json(1));`);
    expect(result.routes).toMatchObject([{ method, path: "/a", steps: [{ status: 201 }] }]);
    expect(result.diagnostics).toEqual([]);
  });

  it("reads routes of the same path with different methods", () => {
    const result = analyzeApp(
      `app.get("/a", (req, res) => res.json(1));\napp.post("/a", (req, res) => res.json(2));`,
    );
    expect(result.routes.map(({ method }) => method)).toEqual(["GET", "POST"]);
    expect(result.diagnostics).toEqual([]);
  });

  it.each(["/", "/a/b-c_d.json", "/hello/"])("reads the path %s", (path) => {
    const { routes } = analyzeApp(`app.get("${path}", (req, res) => res.json(1));`);
    expect(routes.map((route) => route.path)).toEqual([path]);
  });
});

describe("unsupported routes", () => {
  it.each([
    ["unsupported-route-path", `app.get("/a/:id?", (req, res) => res.json(1));`],
    ["unsupported-route-path", `app.get("/a/:id.json", (req, res) => res.json(1));`],
    ["unsupported-route-path", `app.get("/:a-:b", (req, res) => res.json(1));`],
    ["unsupported-route-path", `app.get("/:id/:id", (req, res) => res.json(1));`],
    ["unsupported-route-path", 'app.get("/:id(\\\\d+)", (req, res) => res.json(1));'],
    ["unsupported-route-path", `app.get("/a*", (req, res) => res.json(1));`],
    ["unsupported-route-path", `app.get("/a//b", (req, res) => res.json(1));`],
    ["unsupported-route-path", `app.get("hello", (req, res) => res.json(1));`],
    ["unsupported-route-path", `app.get(/a/, (req, res) => res.json(1));`],
    ["unsupported-route-path", "app.get(`/${name}`, (req, res) => res.json(1));"],
    ["unsupported-route-handler", `app.get("/a", auth, (req, res) => res.json(1));`],
    ["unsupported-route-handler", `app.get("/a", handler);`],
    ["unsupported-route-handler", `app.get("/a", ...handlers);`],
    ["unsupported-route-handler", `app.get("/a", (req, res) => { log(); res.json(1); });`],
    ["unsupported-route-handler", `app.get("/a", (req, res) => { if (x) res.json(1); });`],
    ["unsupported-route-handler", `app.get("/a", (req, res) => {});`],
    ["unsupported-route-handler", `app.get("/a", (req, res) => { res.send("hi"); });`],
    ["unsupported-route-handler", `app.get("/a", (req, res) => res.set("x", "y").json(1));`],
    ["unsupported-route-handler", `app.get("/a", (req, res) => other.json(1));`],
    ["unsupported-route-handler", `app.get("/a", (req, res) => req.json(1));`],
    ["unsupported-route-handler", `app.get("/a", (req, res) => res.json());`],
    ["unsupported-route-handler", `app.get("/a", (req, res) => res.json(1, 2));`],
    ["unsupported-route-handler", `app.get("/a", function* (req, res) { res.json(1); });`],
    ["unsupported-route-handler", `app.get("/a", (err, req, res, next) => req.json(1));`],
    ["unsupported-route-handler", `app.get("/a", (req, res, x = log()) => res.json(1));`],
    ["unsupported-response-status", `app.get("/a", (req, res) => res.status(code).json(1));`],
    ["unsupported-response-status", `app.get("/a", (req, res) => res.status(204).json(1));`],
    ["unsupported-response-status", `app.get("/a", (req, res) => res.status(200.5).json(1));`],
    ["unsupported-response-status", `app.get("/a", (req, res) => res.status(99).json(1));`],
    ["unsupported-response-body", `app.get("/a", (req, res) => res.json({ a: req.url }));`],
    ["unsupported-route-registration", `if (x) { app.get("/a", (req, res) => res.json(1)); }`],
    ["unsupported-route-registration", `() => { app.get("/a", (req, res) => res.json(1)); };`],
  ])("reports %s for %s", (code, statement) => {
    const result = analyzeApp(statement);
    expect(result.routes).toEqual([]);
    expect(summarize(result)).toEqual([`${code} app.ts:3`]);
  });

  it("names the lowest and the highest status", () => {
    const result = analyzeApp(`app.get("/a", (req, res) => res.status(99).json(1));`);
    expect(result.diagnostics[0]?.message).toContain("from 200 to 599");
  });

  it("points at the value that is not static", () => {
    const result = analyzeApp(
      `app.get("/a", (req, res) => {\n  res.json({\n    now: Date.now(),\n  });\n});`,
    );
    expect(summarize(result)).toEqual(["unsupported-response-body app.ts:5"]);
  });

  it("reports a chained route next to the route it follows", () => {
    const result = analyzeApp(
      `app.get("/a", (req, res) => res.json(1))\n  .get("/b", (req, res) => res.json(2));`,
    );
    expect(result.routes.map((route) => route.path)).toEqual(["/a"]);
    expect(summarize(result)).toEqual(["unsupported-route-registration app.ts:4"]);
  });

  it.each([
    ["the same path", "/a", "(req, res) => res.json(1)", 1],
    ["another case and a trailing slash", "/A/", "(req, res) => res.json(1)", 1],
    ["an unsupported first route", "/a", "handler", 0],
  ])("reports a repeated route with %s", (_name, path, handler, supported) => {
    const result = analyzeApp(
      `app.get("${path}", ${handler});\napp.get("/a", (req, res) => res.json(2));`,
    );
    expect(result.routes).toHaveLength(supported);
    expect(summarize(result)).toContain("duplicate-route app.ts:4");
  });

  it.each([
    ["/a/:id", "/a/top", ["/a/{id}"]],
    ["/a/:id", "/A/:name/", ["/a/{id}"]],
    ["/:a/:b", "/a/:b", ["/{a}/{b}"]],
    ["/a/top", "/a/:id", ["/a/top", "/a/{id}"]],
    ["/a/:id", "/a", ["/a/{id}", "/a"]],
    ["/a/:id", "/b/top", ["/a/{id}", "/b/top"]],
  ])("after %s, reads %s only when it can answer", (first, second, paths) => {
    const result = analyzeApp(
      `app.get("${first}", (req, res) => res.json(1));\napp.get("${second}", (req, res) => res.json(2));`,
    );
    expect(result.routes.map(({ path }) => path)).toEqual(paths);
    expect(summarize(result)).toEqual(paths.length === 1 ? ["duplicate-route app.ts:4"] : []);
  });

  it("names the method of a repeated route", () => {
    const route = `app.post("/a", (req, res) => res.json(1));`;
    const result = analyzeApp(`${route}\n${route}`);
    expect(summarize(result)).toEqual(["duplicate-route app.ts:4"]);
    expect(result.diagnostics[0]?.message).toContain("An earlier POST route");
  });
});

describe("other calls on the app", () => {
  it.each([
    ["unsupported-route-handler", `app.post("/a", handler);`],
    ["unsupported-route-handler", `app.post("/a");`],
    ["unsupported-route-path", `app.delete("/a/:id?", (req, res) => res.json(1));`],
    ["unsupported-app-call", `app.options("/a", (req, res) => res.json(1));`],
    ["unsupported-app-call", `app.POST("/a", (req, res) => res.json(1));`],
    ["unsupported-middleware", `app.use(cors());`],
    ["unsupported-app-call", `app.all("/a", (req, res) => res.json(1));`],
    ["unsupported-app-call", `app.set("json spaces", 2);`],
    ["unsupported-app-call", `app.route("/a").get((req, res) => res.json(1));`],
  ])("reports %s for %s", (code, statement) => {
    expect(summarize(analyzeApp(statement))).toEqual([`${code} app.ts:3`]);
  });

  it.each([
    `app.listen(3000, () => console.log("ready"));`,
    `const server = app.listen(3000);`,
    `const env = app.get("env");`,
    `const map = new Map(); map.get("/hello");`,
    `type App = typeof app;`,
    `export { app };`,
    `export default app;`,
  ])("ignores %s", (statement) => {
    expect(analyzeApp(statement)).toEqual({ routes: [], diagnostics: [] });
  });

  it("looks inside the callback of listen", () => {
    const result = analyzeApp(
      `app.listen(1, () => { app.get("/a", (req, res) => res.json(1)); });`,
    );
    expect(summarize(result)).toEqual(["unsupported-route-registration app.ts:3"]);
  });
});
