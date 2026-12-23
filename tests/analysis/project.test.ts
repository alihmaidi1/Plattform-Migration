import { describe, expect, it } from "vitest";
import { analyzeProject } from "../../src/analysis/index.js";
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
    ["an import alias", `import express from "express";\nimport web = express;`, 2],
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

  describe("when another file loads the whole module of the app", () => {
    const app = `import express from "express";\nexport const app = express();\n${route}`;

    it.each([
      ["require", `const { app } = require("./app");\n${route}`],
      ["require with an extension", `const { app } = require("./app.js");\n${route}`],
      ["a direct call on require", `require("./app").app.get("/b", handler);`],
      ["a dynamic import", `const { app } = await import("./app");\n${route}`],
      ["import().then", `import("./app").then(({ app }) => { ${route} });`],
      ["import = require", `import web = require("./app");\nconst { app } = web;\n${route}`],
      ["a namespace import", `import * as web from "./app";\nconst { app } = web;\n${route}`],
      ["a namespace export", `export * as web from "./app";`],
    ])("reports %s", (_name, source) => {
      const result = analyzeFiles({ "app.ts": app, "routes.ts": source });
      expect(result.routes.map((found) => found.source.file)).toEqual(["app.ts"]);
      expect(summarize(result)).toEqual(["unsupported-app-usage routes.ts:1"]);
    });

    it.each([
      ["a default export", `export default app;`],
      ["export =", `export = app;`],
    ])("finds the app behind %s", (_name, exportStatement) => {
      const result = analyzeFiles({
        "app.ts": `import express from "express";\nconst app = express();\n${exportStatement}`,
        "routes.ts": `const app = require("./app");\n${route}`,
      });
      expect(summarize(result)).toEqual(["unsupported-app-usage routes.ts:1"]);
    });

    it("reports import = require once, and the route behind it", () => {
      const result = analyzeFiles({
        "app.ts": `import express from "express";\nconst app = express();\nexport = app;`,
        "routes.ts": `import app = require("./app");\n${route}`,
      });
      expect(summarize(result)).toEqual([
        "unsupported-app-usage routes.ts:1",
        "unsupported-route-registration routes.ts:2",
      ]);
    });

    it("finds the app behind a folder and a re-export", () => {
      const result = analyzeFiles({
        "server/app.ts": app,
        "server/index.ts": `export * from "./app";`,
        "routes.ts": `const { app } = require("./server");\n${route}`,
      });
      expect(summarize(result)).toEqual(["unsupported-app-usage routes.ts:1"]);
    });

    it.each([
      ["a module without the app", `const { port } = require("./config");`],
      ["a package", `const { readFileSync } = require("node:fs");`],
      ["require for its side effects", `require("./app");`],
      ["import() for its side effects", `await import("./app");`],
      ["a type import", `import type * as web from "./app";\nlet a: typeof import("./app");`],
      ["a type import = require", `import type web = require("./app");`],
    ])("does not report %s", (_name, source) => {
      const files = { "app.ts": app, "config.ts": `export const port = 1;`, "server.ts": source };
      expect(analyzeFiles(files).diagnostics).toEqual([]);
    });
  });

  it("reports the routes of a project with more than one app", () => {
    const source = `import express from "express";\nconst app = express();\nconst admin = express();\n${route}`;
    const result = analyzeFiles({ "app.ts": source });
    expect(result.routes).toEqual([]);
    expect(summarize(result)).toEqual(["unsupported-multiple-apps app.ts:4"]);
  });
});

describe("the version of Express", () => {
  const app = `import express from "express";\nconst app = express();\n${route}\napp.listen(1);`;
  const analyzeWith = (packageJson: string) =>
    analyzeFiles({ "app.ts": app, "package.json": packageJson });

  it.each(["3.21.2", "^3.0.0", "~2.5", "3.x", "2 || 3", "v3", "6.0.0-alpha.1"])(
    "stops the conversion for %s",
    (version) => {
      const result = analyzeWith(`{\n"dependencies": {\n"express": "${version}" } }`);
      expect(result.routes).toEqual([]);
      expect(summarize(result)).toEqual([
        "unsupported-express-version app.ts:3",
        "unsupported-express-version package.json:3",
      ]);
    },
  );

  it("names the supported versions", () => {
    const { diagnostics } = analyzeWith(`{ "dependencies": { "express": "3.21.2" } }`);
    expect(diagnostics.map(({ message }) => message)).toContain(
      "Only Express 4 and 5 are supported, so no route of the project is converted.",
    );
  });

  it.each(["4.21.0", "^4", "~5.1", "5.x", "^5.0.0-beta.1", "3 || 4", ">=3", "*", "latest"])(
    "converts for %s",
    (version) => {
      const result = analyzeWith(`{ "devDependencies": { "express": "${version}" } }`);
      expect(result.routes).toHaveLength(1);
      expect(result.diagnostics).toEqual([]);
    },
  );

  it.each(["optionalDependencies", "peerDependencies"])("also reads %s", (list) => {
    const result = analyzeWith(
      `{ "dependencies": { "express": "^4.0.0" }, "${list}": { "express": "^3.0.0" } }`,
    );
    expect(result.routes).toEqual([]);
  });

  it.each([
    ["no list", `{}`],
    ["another package", `{ "dependencies": { "express-session": "1.0.0" } }`],
    ["a value that is not text", `{ "dependencies": { "express": 3 } }`],
    ["no object", `3`],
    ["no text", ``],
  ])("converts with %s", (_name, packageJson) => {
    expect(analyzeWith(packageJson).routes).toHaveLength(1);
  });
});

describe("imports of the project's own files", () => {
  const app = `import express from "express";\nexport const app = express();\n${route}`;
  const aliases = { "@/*": ["./src/*"], "#main": ["./src/app.ts"] };

  it.each([
    ["paths", { "tsconfig.json": { compilerOptions: { paths: aliases } } }],
    [
      "paths with baseUrl",
      { "tsconfig.json": { compilerOptions: { baseUrl: ".", paths: aliases } } },
    ],
    [
      "paths from an extended file",
      {
        "tsconfig.json": { extends: "./config/base.json" },
        "config/base.json": {
          compilerOptions: { paths: { "@/*": ["../src/*"], "#main": ["../src/app.ts"] } },
        },
      },
    ],
  ])("follows an alias from %s", (_name, configs) => {
    const texts = Object.entries(configs).map(([path, config]) => [path, JSON.stringify(config)]);
    const result = analyzeFiles({
      ...(Object.fromEntries(texts) as Record<string, string>),
      "src/app.ts": app,
      "src/one.ts": `import { app } from "@/app";\n${route}`,
      "src/two.ts": `import { app } from "#main";\n${route}`,
      "src/three.ts": `const { app } = require("@/app");\n${route}`,
    });
    expect(result.routes.map((found) => found.source.file)).toEqual(["src/app.ts"]);
    expect(summarize(result)).toEqual([
      "unsupported-route-registration src/one.ts:2",
      "unsupported-app-usage src/three.ts:1",
      "unsupported-route-registration src/two.ts:2",
    ]);
  });

  it.each([
    `import { app } from "./missing";`,
    `import "./missing.js";`,
    `export * from "../missing";`,
    `const missing = require("./missing");`,
    `await import("./missing");`,
    `import { app } from "@/missing";`,
  ])("reports %s when the file does not exist", (statement) => {
    const result = analyzeFiles({
      "tsconfig.json": JSON.stringify({ compilerOptions: { paths: aliases } }),
      "src/routes.ts": `\n${statement}\n${route}`,
    });
    expect(result.routes).toEqual([]);
    expect(summarize(result)).toEqual(["unresolved-import src/routes.ts:2"]);
  });

  it.each([
    `import pg from "pg";`,
    `import x from "@scope/package";`,
    `import logo from "./logo.svg";`,
    `import logo from "@/icon.svg";`,
    `import data from "./data.json";`,
    `import type { A } from "./missing";`,
    `export type { A } from "./missing";`,
    `import type a = require("./missing");`,
    `import type { A } from "./types";`,
  ])("does not report %s", (statement) => {
    const result = analyzeFiles({
      "tsconfig.json": `{ "compilerOptions": { "paths": { "@/*": ["./src/*"], "*": ["./lib/*"] } } }`,
      "routes.ts": statement,
      "logo.svg": "",
      "src/icon.svg": "",
      "data.json": "{}",
      "types.d.ts": "export type A = 1;",
    });
    expect(result.diagnostics).toEqual([]);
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

  it.each([
    ["require", `\nconst { app } = require("./app");\n${route}`],
    ["a named import", `\nimport { app } from "./app";\n${route}`],
    ["a namespace import", `\nimport * as web from "./app";\nweb.app.get("/b", handler);`],
  ])("reports JavaScript that loads the app with %s", (_name, source) => {
    const result = analyzeFiles({ "app.ts": `${app}\nexport { app };`, "routes.js": source });
    expect(summarize(result)).toEqual(["unsupported-source-language routes.js:2"]);
  });

  it("ignores JavaScript that imports something else from the file of the app", () => {
    const result = analyzeFiles({
      "app.ts": `${app}\nexport { app };\nexport const port = 1;`,
      "script.js": `import { port } from "./app";`,
    });
    expect(result.diagnostics).toEqual([]);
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
