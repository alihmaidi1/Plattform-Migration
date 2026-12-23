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

  it("names the line of the cause", () => {
    const { diagnostics } = analyzeApp(`app.use(checkLogin);\n${about}`);
    expect(diagnostics[1]?.message).toContain("app.ts:3");
  });

  it("keeps a route that comes first", () => {
    const result = analyzeApp(`${about}\napp.use(notFound);\ncreateServer(app);`);
    expect(readPaths(result)).toEqual(["/about"]);
  });

  it.each([`root.use("/api", app);`, `createServer((req, res) => app(req, res));`])(
    "rejects a route before %s, which runs before the whole app",
    (statement) => {
      const result = analyzeApp(`${about}\n${statement}`);
      expect(readPaths(result)).toEqual([]);
      expect(summarize(result)).toContain("affected-route app.ts:3");
    },
  );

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
