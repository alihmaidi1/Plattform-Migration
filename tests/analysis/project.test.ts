import { describe, expect, it } from "vitest";
import { analyzeProject } from "../../src/analysis/analyze-project.js";
import { analyzeApp, analyzeFiles, summarize } from "./analyze-source.js";

const route = `app.get("/a", (req, res) => { res.json(1); });`;

describe("how the app is created", () => {
  it.each([
    ["another name", `import web from "express";\nconst app = web();\n${route}`],
    ["an exported app", `import express from "express";\nexport const app = express();\n${route}`],
    [
      "type imports",
      `import express, { Express, Request } from "express";\nconst app: Express = express();\n${route}\ninterface A extends Request { b: express.Response }\ninterface C extends express.Request {}`,
    ],
  ])("accepts %s", (_name, source) => {
    const result = analyzeFiles({ "app.ts": source });
    expect(result.diagnostics).toEqual([]);
    expect(result.routes).toHaveLength(1);
  });

  it.each([
    ["a let variable", `import express from "express";\nlet app = express();`, 2],
    ["a namespace import", `import * as express from "express";\nconst app = express();`, 2],
    ["require", `\nconst app = require("express")();`, 2],
    ["import = require", `\nimport express = require("express");`, 2],
    ["a dynamic import", `\nconst express = await import("express");`, 2],
    ["a re-export", `\nexport { default } from "express";`, 2],
    [
      "a class that extends Express",
      `import { Router } from "express";\nclass Routes extends Router {}`,
      2,
    ],
    ["an exported express", `import express from "express";\nexport { express };`, 2],
    ["Router()", `import { Router } from "express";\nconst router = Router();`, 2],
    ["express.Router()", `import express from "express";\nconst router = express.Router();`, 2],
  ])("reports %s", (_name, source, line) => {
    const result = analyzeFiles({ "app.ts": `${source}\n${route}` });
    expect(result.routes).toEqual([]);
    expect(summarize(result)).toEqual([`unsupported-express-usage app.ts:${String(line)}`]);
  });

  it("ignores a local function named express", () => {
    const source = `const express = () => new Map();\nconst app = express();\n${route}`;
    expect(analyzeFiles({ "app.ts": source })).toEqual({ routes: [], diagnostics: [] });
  });
});

describe("where the app goes", () => {
  it.each([
    `registerRoutes(app);`,
    `const other = app;`,
    `const options = { app };`,
    `app["get"]("/a", handler);`,
    `app.locals.title = "x";`,
  ])("reports %s", (statement) => {
    expect(summarize(analyzeApp(statement))).toEqual(["unsupported-app-usage app.ts:3"]);
  });

  it.each(["./app.js", "./app"])("reports a route on an app imported from %s", (specifier) => {
    const result = analyzeFiles({
      "app.ts": `import express from "express";\nconst app = express();\n${route}\nexport default app;`,
      "routes.ts": `import app from "${specifier}";\n${route}\napp.listen(3000);`,
    });
    expect(result.routes.map((found) => found.source.file)).toEqual(["app.ts"]);
    expect(summarize(result)).toEqual(["unsupported-route-registration routes.ts:2"]);
  });

  it("reports the routes of a project with more than one app", () => {
    const source = `import express from "express";\nconst app = express();\nconst admin = express();\n${route}`;
    const result = analyzeFiles({ "app.ts": source });
    expect(result.routes).toEqual([]);
    expect(summarize(result)).toEqual(["unsupported-multiple-apps app.ts:4"]);
  });
});

describe("source files", () => {
  const app = `import express from "express";\nconst app = express();\n${route}`;

  it("skips node_modules, hidden folders and declaration files", () => {
    const result = analyzeFiles({
      "node_modules/x/app.ts": app,
      ".cache/app.ts": app,
      "app.d.ts": app,
    });
    expect(result).toEqual({ routes: [], diagnostics: [] });
  });

  it("reports a file with a syntax error once and reads no route from it", () => {
    const result = analyzeFiles({ "app.ts": `${app}\nconst = ;\nconst = ;` });
    expect(result.routes).toEqual([]);
    expect(summarize(result)).toEqual(["syntax-error app.ts:4"]);
  });

  it("reports JavaScript that uses Express and ignores other JavaScript", () => {
    const result = analyzeFiles({
      "a.js": app,
      "b.cjs": `\nconst express = require("express");`,
      "c.js": `export const x = 1;`,
    });
    expect(result.routes).toEqual([]);
    expect(summarize(result)).toEqual([
      "unsupported-source-language a.js:1",
      "unsupported-source-language b.cjs:2",
    ]);
  });

  it("reads files in a fixed order", () => {
    const usage = `import { Router } from "express";\nRouter();`;
    const result = analyzeFiles({ "b.ts": usage, "a/z.ts": usage, "a.ts": usage });
    expect(result.diagnostics.map(({ source }) => source.file)).toEqual(["a.ts", "a/z.ts", "b.ts"]);
  });

  it("fails when the source folder does not exist", () => {
    expect(() => analyzeProject("no-such-folder")).toThrow("no-such-folder");
  });
});
