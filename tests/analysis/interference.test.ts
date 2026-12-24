import { describe, expect, it } from "vitest";
import { analyzeApp, analyzeFiles, summarize } from "./analyze-source.js";

const about = `app.get("/about", (req, res) => res.json(1));`;

function readPaths({ routes }: ReturnType<typeof analyzeApp>) {
  return routes.map(({ path }) => path);
}

describe("unsupported code before a route", () => {
  it.each([
    ["middleware", `app.use(checkLogin);`],
    ["middleware on the root", `app.use("/", checkLogin);`],
    ["middleware on the same path", `app.use("/About", checkLogin);`],
    ["middleware on several paths", `app.use(["/about"], checkLogin);`],
    ["a pattern route", `app.get("/:page", handler);`],
    ["an optional part", `app.get("/about/:id?", handler);`],
    ["a wildcard", `app.get("*", handler);`],
    ["a regular expression", `app.get(/.*/, handler);`],
    ["a computed path", "app.get(`/${name}`, handler);"],
    ["app.all", `app.all("/about/", handler);`],
    ["app.route", `app.route("/about").get(handler);`],
    ["a function that gets the app", `addMiddleware(app);`],
    ["a chained call", `app.get("/a", handler).use(checkLogin);`],
    ["a changed response", `express.response.json = wrap;`],
    ["a condition", `if (secure) app.use(checkLogin);`],
  ])("rejects the route after %s", (_name, statement) => {
    const result = analyzeApp(`${statement}\n${about}`);
    expect(readPaths(result)).toEqual([]);
    expect(summarize(result)).toContain("affected-route app.ts:4");
  });

  // A call on the app returns the app, so whoever gets the result can add middleware.
  it.each([
    ["a function", `secure(app.get("/a", (req, res) => res.json(1)));`],
    ["a constant", `const api = app.set("x", 1);\napi.use(checkLogin);`],
    ["a call in brackets", `(app.set("x", 1)).use(checkLogin);`],
    ["a call by a computed name", `app.set("x", 1)["use"](checkLogin);`],
    ["the caller of a function", `const setUp = () => app.set("x", 1);`],
    ["a function, after a chain", `secure(app.set("x", 1).set("y", 2));`],
  ])("rejects the route when the result of a call on the app goes to %s", (_name, statement) => {
    const result = analyzeApp(`${statement}\n${about}`);
    expect(readPaths(result)).toEqual([]);
    expect(summarize(result)).toContainEqual(
      expect.stringMatching(/^unsupported-(app-usage|route-)/),
    );
  });

  it.each([
    ["app-usage", "a function that gets the app", `app.post("/login", createLogin(app));`],
    ["app-usage", "a handler that uses the app", `app.post("/b", () => { secure(app); });`],
    ["middleware", "a handler that adds middleware", `app.post("/b", () => { app.use(secure); });`],
  ])("reports %s for %s inside a call on the app", (code, _name, statement) => {
    const result = analyzeApp(`${statement}\n${about}`);
    expect(summarize(result).sort()).toEqual(
      [
        "affected-route app.ts:4",
        `unsupported-${code} app.ts:3`,
        "unsupported-route-handler app.ts:3",
      ].sort(),
    );
  });

  it("reports a route that is an argument, and the function that gets the app", () => {
    const result = analyzeApp(`secure(app.get("/a", (req, res) => res.json(1)));`);
    expect(result.routes).toEqual([]);
    expect(summarize(result)).toEqual([
      "unsupported-app-usage app.ts:3",
      "unsupported-route-registration app.ts:3",
    ]);
  });

  it.each([
    `void app.set("x", 1);`,
    `if (a) app.set("x", 1);`,
    `a && app.set("x", 1);`,
    `a ? (app.set("x", 1)) : undefined;`,
    `["/a"].forEach((path) => app.post(path, handler));`,
    `app.locals.title = "x";`,
    `const isOn = app.enabled("x");`,
    `const server = app.set("x", 1).listen(3000);`,
    `app.post("/b", (req, res) => res.json(app.get("env")));`,
  ])("keeps the route after %s, which passes nothing on", (statement) => {
    const result = analyzeApp(`${statement}\n${about}`);
    expect(readPaths(result)).toEqual(["/about"]);
    expect(result.diagnostics).toHaveLength(1);
  });

  it.each([
    ["middleware on another path", `app.use("/admin", checkLogin);`],
    ["middleware on a path that only starts alike", `app.use("/ab", checkLogin);`],
    ["a pattern under another path", `app.get("/users/:id", handler);`],
    ["app.all on another path", `app.all("/", handler);`],
    ["another method", `app.post("/about", handler);`],
    ["a setting", `app.set("port", 3000);`],
  ])("keeps the route after %s", (_name, statement) => {
    const result = analyzeApp(`${statement}\n${about}`);
    expect(readPaths(result)).toEqual(["/about"]);
    expect(result.diagnostics).toHaveLength(1);
  });

  it.each([
    [`app.post("/:page", handler);`, ["GET"]],
    [`app.get("/:page", handler);`, ["POST"]],
    [`app.all("/about", handler);`, []],
    [`app.route("/about").post(handler);`, []],
    [`app.use("/about", checkLogin);`, []],
  ])("after %s, keeps only routes of another method", (statement, methods) => {
    const { routes } = analyzeApp(
      `${statement}\n${about}\napp.post("/about", (req, res) => res.json(1));`,
    );
    expect(routes.map(({ method }) => method)).toEqual(methods);
  });

  it("rejects a DELETE route after app.del, its other name in Express 4", () => {
    const result = analyzeApp(
      `app.del("/a", checkLogin);\napp.delete("/a", (req, res) => res.json(1));\n${about}`,
    );
    expect(readPaths(result)).toEqual(["/about"]);
    expect(summarize(result)).toEqual(["unsupported-app-call app.ts:3", "affected-route app.ts:4"]);
  });

  it.each([
    [`app.use("/users/7", checkLogin);`, "folder"],
    [`app.get("/users/top", handler);`, "route"],
    [`app.all("/:any/top", handler);`, "pattern"],
  ])("rejects a route with a parameter after %s", (statement) => {
    const result = analyzeApp(
      `${statement}\napp.get("/users/:id", (req, res) => res.json(1));\n${about}`,
    );
    expect(readPaths(result)).toEqual(["/about"]);
    expect(summarize(result)).toContain("affected-route app.ts:4");
  });

  it.each([
    [`app.param("id", check);`, ["/a/{name}"]],
    [`app.param(["id"], check);`, []],
  ])("rejects the routes whose parameter %s checks, also before it", (statement, paths) => {
    const routes = ["id", "name"].map(
      (name) => `app.get("/${name === "id" ? "u" : "a"}/:${name}", (req, res) => res.json(1));`,
    );
    for (const lines of [
      [statement, ...routes],
      [...routes, statement],
    ]) {
      expect(readPaths(analyzeApp([...lines, about].join("\n")))).toEqual([...paths, "/about"]);
    }
  });

  it("rejects a route that an affected route would have answered", () => {
    const ok = "(req, res) => res.json(1)";
    const result = analyzeApp(
      `app.use("/a/b", checkLogin);\napp.get("/:x/b", ${ok});\napp.get("/c/:y", ${ok});\napp.post("/c/:y", ${ok});`,
    );
    expect(result.routes.map(({ method, path }) => `${method} ${path}`)).toEqual(["POST /c/{y}"]);
    expect(summarize(result)).toEqual([
      "unsupported-middleware app.ts:3",
      "affected-route app.ts:4",
      "affected-route app.ts:5",
    ]);
  });

  it("names the line of the cause", () => {
    const { diagnostics } = analyzeApp(`app.use(checkLogin);\n${about}`);
    expect(diagnostics[1]?.message).toContain("app.ts:3");
  });

  it("keeps a route that comes first", () => {
    const result = analyzeApp(`${about}\napp.use(notFound);\ncreateServer(app);`);
    expect(readPaths(result)).toEqual(["/about"]);
  });

  it.each([
    `root.use("/api", app);`,
    `root.use("/api", app.set("a", 1).set("b", 2));`,
    `app.response.json = wrap;`,
    `createServer((req, res) => app(req, res));`,
  ])("rejects a route before %s, which runs before the whole app", (statement) => {
    const result = analyzeApp(`${about}\n${statement}`);
    expect(readPaths(result)).toEqual([]);
    expect(summarize(result)).toContain("affected-route app.ts:3");
  });

  it.each([
    [`import express, { response } from "express";`, `response.json = wrap;`],
    [`import express, { request as r } from "express";`, `change(r);`],
    [`import express, { application } from "express";`, `application.get = wrap;`],
    [`import express from "express";`, `express["response"].json = wrap;`],
    [`import express from "express";`, `const { response } = express;`],
    [`import express from "express";`, `change(express);`],
    [`import express from "express";`, `const { Router, ...rest } = express;`],
    [`import express from "express";`, `express[name].json = wrap;`],
    [`import express, { default as e } from "express";`, `e.response.json = wrap;`],
  ])("rejects every route after %s and %s", (start, change) => {
    const result = analyzeFiles({
      "app.ts": `${start}\nconst app = express();\n${about}\n${change}`,
    });
    expect(summarize(result)).toEqual([
      "affected-route app.ts:3",
      "unsupported-express-usage app.ts:4",
    ]);
  });

  it("keeps the routes when express is used for something else", () => {
    const result = analyzeFiles({
      "app.ts": `import express, { Router } from "express";\nconst app = express();\n${about}\nexpress.Router();\nRouter();\nconst { json, static: files } = express;\nexpress["static"]("public");`,
    });
    expect(readPaths(result)).toEqual(["/about"]);
  });

  it("keeps a route when the handler of another one reads app.locals", () => {
    const result = analyzeApp(
      `${about}\napp.post("/b", (req, res) => res.json(app.locals.count));`,
    );
    expect(readPaths(result)).toEqual(["/about"]);
  });

  it("rejects a route before a function that may be called earlier", () => {
    const result = analyzeApp(`secure();\n${about}\nfunction secure() { app.use(checkLogin); }`);
    expect(readPaths(result)).toEqual([]);
    expect(summarize(result)).toEqual([
      "affected-route app.ts:4",
      "unsupported-middleware app.ts:5",
    ]);
  });
});

describe("unsupported code in another file", () => {
  const secure = `import { app } from "./app";\nexport function secure() { app.use(checkLogin); }`;
  const writeApp = (start: string) =>
    `${start}\nimport express from "express";\nexport const app = express();\n${about}`;

  it.each([
    ["directly", `import { secure } from "./secure";`, {}],
    ["through another file", `import "./setup";`, { "setup.ts": `export * from "./secure";` }],
    ["with require", `const { secure } = require("./secure");`, {}],
  ])("rejects the route when the file of the app loads it %s", (_name, start, files) => {
    const result = analyzeFiles({ "app.ts": writeApp(start), "secure.ts": secure, ...files });
    expect(readPaths(result)).toEqual([]);
    expect(summarize(result)).toEqual([
      "affected-route app.ts:4",
      "unsupported-middleware secure.ts:2",
    ]);
  });

  it.each([
    ["JavaScript", "secure.js", secure],
    [
      "a file that loads the whole app",
      "secure.ts",
      `const { app } = require("./app");\napp.use(x);`,
    ],
    ["a file with a syntax error", "secure.ts", `const = ;`],
  ])("rejects the route when the file of the app loads %s", (_name, path, source) => {
    const result = analyzeFiles({ "app.ts": writeApp(`import "./secure";`), [path]: source });
    expect(readPaths(result)).toEqual([]);
    expect(summarize(result)).toContain("affected-route app.ts:4");
  });

  it.each([
    ["a computed name", `readNames().forEach((name) => require("./" + name));`, "secure.ts", {}],
    ["a declaration", `import "./secure";`, "secure.js", { "secure.d.ts": "export {};" }],
  ])("rejects the route when the file is loaded through %s", (_name, start, path, files) => {
    const result = analyzeFiles({ "app.ts": writeApp(start), [path]: secure, ...files });
    expect(readPaths(result)).toEqual([]);
  });

  it("rejects the route when another file mounts the app", () => {
    const result = analyzeFiles({
      "app.ts": writeApp(""),
      "server.ts": `import { app } from "./app";\nroot.use("/api", app);`,
    });
    expect(readPaths(result)).toEqual([]);
  });

  it("keeps the route when only other files use the app, such as a server or a test", () => {
    const result = analyzeFiles({
      "app.ts": writeApp(`import type { Server } from "./server";`),
      "server.ts": `import { app } from "./app";\ncreateServer(app);`,
      "app.test.ts": `import { app } from "./app";\nit("works", () => request(app));`,
    });
    expect(readPaths(result)).toEqual(["/about"]);
  });
});
