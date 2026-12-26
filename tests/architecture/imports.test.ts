import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const cruiser = join(root, "node_modules/dependency-cruiser/bin/dependency-cruiser.mjs");
const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

/** Every file of the sample that others import. */
const TARGETS = [
  "src/cli/index.ts",
  "src/engine/index.ts",
  "src/engine/steps/index.ts",
  "src/engine/steps/read.ts",
  "src/rules/shared/index.ts",
  "src/rules/shared/names/index.ts",
  "src/rules/express/index.ts",
  "src/rules/aspnet/index.ts",
  "src/helpers/index.ts",
  "tests/index.ts",
];

it("lets each layer use what it may use", () => {
  const violations = check([
    ["src/cli/a.ts", "src/engine/index.ts"],
    ["src/engine/b.ts", "src/rules/shared/index.ts"],
    ["src/engine/b.ts", "src/rules/express/index.ts"],
    ["src/engine/b.ts", "src/rules/aspnet/index.ts"],
    ["src/engine/b.ts", "src/engine/steps/index.ts"],
    ["src/rules/express/c.ts", "src/rules/shared/index.ts"],
    ["src/rules/aspnet/d.ts", "src/rules/shared/index.ts"],
    ["src/rules/shared/e.ts", "src/rules/shared/names/index.ts"],
  ]);

  expect(violations).toEqual([]);
});

it.each([
  ["src/cli/a.ts", "src/rules/shared/index.ts", "cli-uses-only-the-engine"],
  ["src/cli/a.ts", "src/rules/express/index.ts", "cli-uses-only-the-engine"],
  ["src/engine/a.ts", "src/cli/index.ts", "nothing-uses-the-cli"],
  ["src/rules/shared/a.ts", "src/rules/express/index.ts", "shared-rules-stand-alone"],
  ["src/rules/shared/a.ts", "src/engine/index.ts", "shared-rules-stand-alone"],
  ["src/rules/express/a.ts", "src/rules/aspnet/index.ts", "frameworks-do-not-know-each-other"],
  ["src/rules/aspnet/a.ts", "src/engine/index.ts", "frameworks-do-not-know-each-other"],
  ["src/engine/a.ts", "src/engine/steps/read.ts", "folders-have-one-door"],
  ["src/cli/a.ts", "src/engine/steps/index.ts", "inner-folders-are-private"],
  ["src/engine/a.ts", "src/rules/shared/names/index.ts", "inner-folders-are-private"],
  ["src/rules/express/a.ts", "node:fs", "rules-do-not-use-the-disk"],
  ["src/rules/index.ts", "src/rules/express/index.ts", "code-stands-in-a-layer"],
  ["src/engine/a.ts", "src/helpers/index.ts", "only-layers-are-used"],
  ["src/engine/a.ts", "tests/index.ts", "src-does-not-import-tests"],
  ["src/engine/a.ts", "dev-tool", "src-uses-only-runtime-dependencies"],
  ["src/engine/a.ts", "./missing.js", "no-unresolvable"],
])("refuses that %s imports %s", (from, to, rule) => {
  expect(check([[from, to]])).toEqual([`${rule}: ${from}`]);
});

it("refuses two files that import each other", () => {
  const violations = check([
    ["src/engine/a.ts", "src/engine/b.ts"],
    ["src/engine/b.ts", "src/engine/a.ts"],
  ]);

  expect(violations).toContain("no-circular: src/engine/a.ts");
});

it("also sees an import of a type", () => {
  const violations = check([["src/engine/a.ts", "src/cli/index.ts"]], "import type {} from");

  expect(violations).toEqual(["nothing-uses-the-cli: src/engine/a.ts"]);
});

/** Writes a small project with these imports and runs the real check on it. */
function check(imports: readonly (readonly [string, string])[], keyword = "import"): string[] {
  const folder = mkdtempSync(join(tmpdir(), "layers-"));
  folders.push(folder);
  cpSync(join(root, "tsconfig.json"), join(folder, "tsconfig.json"));

  write(folder, "package.json", '{ "type": "module", "devDependencies": { "dev-tool": "1.0.0" } }');
  write(folder, "node_modules/dev-tool/package.json", '{ "name": "dev-tool", "version": "1.0.0" }');
  write(folder, "node_modules/dev-tool/index.js", "module.exports = 1;");
  for (const target of TARGETS) write(folder, target, "export const part = 1;\n");
  for (const from of new Set(imports.map(([file]) => file))) {
    const lines = imports
      .filter(([file]) => file === from)
      .map(([, to]) => `${keyword} "${findPath(from, to)}";\n`);
    write(folder, from, lines.join(""));
  }

  const config = join(root, ".dependency-cruiser.js");
  const args = [cruiser, "src", "tests", "--config", config, "--output-type", "json"];
  const run = spawnSync(process.execPath, args, { cwd: folder, encoding: "utf8" });
  const report = JSON.parse(run.stdout) as Report;
  // Without this, a sample that is not read at all would look like one without mistakes.
  expect(report.summary.totalCruised).toBeGreaterThanOrEqual(TARGETS.length + 1);
  return report.summary.violations.map(({ rule, from }) => `${rule.name}: ${from}`);
}

interface Report {
  summary: { totalCruised: number; violations: { rule: { name: string }; from: string }[] };
}

function findPath(from: string, to: string): string {
  if (!/^(src|tests)\//.test(to)) return to;
  const up = "../".repeat(from.split("/").length - 1);
  return `${up}${to.replace(/\.ts$/, ".js")}`;
}

function write(folder: string, file: string, text: string): void {
  mkdirSync(dirname(join(folder, file)), { recursive: true });
  writeFileSync(join(folder, file), text);
}
