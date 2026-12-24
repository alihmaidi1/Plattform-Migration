import { expect, it } from "vitest";
import { analyzeApp, analyzeFiles } from "./analyze-source.js";

const app = `export const app = express();`;
const start = `import express from "express";\n`;
const route = `app.get("/a", (req, res) => res.json(1));`;

/** The parts as short text, such as `used function f app.ts:4`, without the app and its calls. */
function list({ parts = [] }: ReturnType<typeof analyzeApp>): string[] {
  return parts
    .filter(({ name, use }) => use !== "built-in" && !name.startsWith("app."))
    .map(({ kind, name, source, use }) =>
      kind === "file"
        ? `${use} file ${source.file}`
        : `${use} ${kind} ${name} ${source.file}:${String(source.line)}`,
    );
}

function listFiles(files: Record<string, string>) {
  return list(analyzeFiles(files));
}

it("lists what the app does itself as built in", () => {
  const { parts } = analyzeApp(
    `app.use(express.json());\nconst server = app.listen(1, () => { console.log("up"); });`,
  );
  expect(parts?.map(({ name, use }) => `${use} ${name}`)).toEqual([
    "built-in app",
    "built-in app.use(express.json());",
    "built-in server",
  ]);
});

it("lists code that runs at the start, also after the app listens", () => {
  const code = `app.listen(1, () => {
  console.log("up");
  warm();
});
setInterval(() => {
  tick();
}, 5);
if (warm) warm();
function warm() {}
const tick = () => {};
const db = connect();`;
  expect(list(analyzeApp(`${code}\n${route}`))).toEqual([
    "used start-up warm(); app.ts:5",
    "used start-up setInterval(() => { app.ts:7",
    "used start-up if (warm) warm(); app.ts:10",
    "used function warm app.ts:11",
    "used function tick app.ts:12",
    "used value db app.ts:13",
  ]);
});

it("follows what is used through other parts", () => {
  const code = `app.get("/a", (req, res) => res.json(one()));
function one() { return two(); }
const two = () => new Three().run();
class Three { run() { return NAMES.a; } }
const NAMES = { a: 1 };
function four() { return five(); }
function five() { return four(); }
class Six {}
enum Seven { a }
const [eight, { nine: ten }] = [1, { nine: 2 }];`;
  expect(list(analyzeApp(code))).toEqual([
    "used function one app.ts:4",
    "used function two app.ts:5",
    "used class Three app.ts:6",
    "used value NAMES app.ts:7",
    "unused function four app.ts:8",
    "unused function five app.ts:9",
    "unused class Six app.ts:10",
    "unused value Seven app.ts:11",
    "unused value [eight, { nine: ten }] app.ts:12",
  ]);
});

it("follows names into other files", () => {
  const files = {
    "app.ts": `${start}import service, { a as renamed } from "./b";
import * as rules from "./rules";
import * as whole from "./whole";
import "./effect";
import "dotenv/config";
${app}
app.get("/a", (req, res) => res.json([service.run(), renamed, rules.one(), give(whole)]));`,
    "b.ts": `export { a } from "./c";\nexport default { run() {} };\nexport const other = 1;`,
    "c.ts": `export const a = 1;\nexport const z = 1;`,
    "effect.ts": `connect();`,
    "rules.ts": `export function one() {}\nexport function two() {}`,
    "whole.ts": `export function x() {}`,
  };
  expect(listFiles(files)).toEqual([
    `used start-up import "dotenv/config"; app.ts:6`,
    "used value default b.ts:2",
    "unused value other b.ts:3",
    "used value a c.ts:1",
    "unused value z c.ts:2",
    "used start-up connect(); effect.ts:1",
    "used function one rules.ts:1",
    "unused function two rules.ts:2",
    "used function x whole.ts:1",
  ]);
});

it("takes everything in a file that require() loads as used", () => {
  const code = `${start}${app}\nconst rules = require("./rules");\n${route}`;
  expect(listFiles({ "app.ts": code, "rules.ts": `export function f() {}` })).toEqual([
    "used function f rules.ts:1",
  ]);
});

it("starts at the file that loads the app, but not at a test", () => {
  const files = {
    "app.ts": `${start}${app}\n${route}`,
    "old/email.ts": `export function send() {}`,
    "server.ts": `import { app } from "./app";\nimport { job } from "./job";\njob();\napp.listen(1);`,
    "job.ts": `export const job = () => {};`,
    "src/app.test.ts": `import { app } from "../app";\ncheck(app);`,
    "test/app.ts": `import { app } from "../app";\ncheck(app);`,
  };
  expect(listFiles(files)).toEqual([
    "used function job job.ts:1",
    "unused file old/email.ts",
    "used start-up job(); server.ts:3",
    "unused file src/app.test.ts",
    "unused file test/app.ts",
  ]);
});

it("counts a file that is not read as one part", () => {
  const files = {
    "app.ts": `${start}import { a } from "./a.js";\nimport { b } from "./b";\n${app}\n${route}`,
    "a.js": `import { c } from "./c.js";\nexport const a = c;`,
    "b.ts": `export const b = ;`,
    "c.ts": `export const c = 1;\nexport const d = 1;`,
  };
  expect(listFiles(files)).toEqual([
    "used file a.js",
    "used file b.ts",
    "used value c c.ts:1",
    "unused value d c.ts:2",
  ]);
});

it("leaves out types and what only names something", () => {
  const files = {
    "app.ts": `"use strict";\n${start}import type { T } from "./types";
import { U } from "./types";
type Own = T | U;
interface Other {}
declare const given: string;
declare function run(): void;
function over(a: string): void;
function over() {}
;
${app}
${route}
export { over };
export default app;`,
    "types.ts": `export type T = 1;\nexport interface U {}`,
    "unused-types.ts": `export type V = 1;`,
  };
  expect(listFiles(files)).toEqual(["unused function over app.ts:10"]);
});

it.each([
  ["an expression", "() => connect()", "connect()"],
  ["a method", "cron.start", "cron.start"],
  ["brackets", "(() => { connect(); })", "connect();"],
  ["work inside a message", "() => { console.log(connect()); }", "console.log(connect());"],
])("lists the code of a listener with %s", (_name, listener, code) => {
  const result = analyzeApp(`app.listen(3000, ${listener});\n${route}`);
  expect(list(result)).toEqual([`used start-up ${code} app.ts:3`]);
});

it("does not take a setting or a reported reader of the body as built in", () => {
  const code = `const env = app.get("env");\nif (env) app.use(express.json());\n${route}`;
  expect(list(analyzeApp(code))).toEqual([
    "used value env app.ts:3",
    "used start-up if (env) app.use(express.json()); app.ts:4",
  ]);
});

it("knows the code that runs with a class", () => {
  const code = `class A { static { run(); } }
class B { static timer = run(); }
class C { @run() a = 1; }
class D extends run() {}
class E { static a = 1; b = run(); static c() { run(); } }
${route}`;
  expect(list(analyzeApp(code)).map((part) => part.split(" ").slice(0, 3).join(" "))).toEqual([
    "used class A",
    "used class B",
    "used class C",
    "used class D",
    "unused class E",
  ]);
});

it("follows a whole module into the files that it exports", () => {
  const files = {
    "app.ts": `${start}import * as all from "./all";\n${app}\n${route}\nconst some = require("./some");\nrequire("./job");\ngive(all);`,
    "all.ts": `export * from "./a";\nexport * as again from "./all";`,
    "a.ts": `export const a = 1;\nconst hidden = 1;`,
    "job.ts": `const service = {};\nexport = service;`,
    "some.ts": `export { b } from "./b";`,
    "b.ts": `export const b = 1;`,
  };
  expect(listFiles(files)).toEqual([
    "used value a a.ts:1",
    "unused value hidden a.ts:2",
    "used start-up give(all); app.ts:7",
    "used value b b.ts:1",
    "used value service job.ts:1",
  ]);
});

it("lists nothing without an app", () => {
  expect(analyzeFiles({ "a.ts": "run();" })).not.toHaveProperty("parts");
});
