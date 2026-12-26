import { join, resolve } from "node:path";
import { ESLint } from "eslint";
import tseslint from "typescript-eslint";
import { expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
// The samples are no files of the project, so the rules that need types cannot read them.
const eslint = new ESLint({
  cwd: root,
  overrideConfig: [{ files: ["**/*.ts"], ...tseslint.configs.disableTypeChecked }],
});

it.each([
  ["src/rules/shared/a.ts", "export const expressRoute = 1;"],
  ["src/rules/shared/a.ts", 'export const target = "ASP.NET Core";'],
  ["src/rules/shared/a.ts", "export const text = `uses Prisma`;"],
  ["src/rules/shared/a.ts", "export const isExpressInstance = 1;"],
  ["src/rules/shared/a.ts", "export const articleCount = 1;"],
  ["src/engine/a.ts", "export const pattern = /^slug$/;"],
  ["src/engine/a.ts", 'export const disk = import("node:fs");'],
  ["src/cli/a.ts", 'export const disk = import("fs/promises");'],
  ["src/engine/a.ts", 'export const host = import("node:process");'],
  ["src/rules/shared/a.ts", 'export const host = import("process");'],
  ["src/rules/express/a.ts", 'export const key = "slug";'],
  ["src/engine/a.ts", "export const isArticle = true;"],
  ["src/cli/a.ts", 'export const example = "fmigration scan ./articles";'],
])("refuses in %s: %s", async (file, code) => {
  expect(await findRules(file, code)).toEqual(["no-restricted-syntax"]);
});

it.each([
  ["src/rules/shared/a.ts", "export const expression = 1;"],
  ["src/rules/shared/a.ts", "// Express calls this a router.\nexport const group = 1;"],
  ["src/rules/express/a.ts", "export const expressRoute = 1;"],
  ["src/engine/a.ts", 'export const target = "ASP.NET Core";'],
  ["tests/a.ts", 'export const path = "/articles/:slug";'],
])("accepts in %s: %s", async (file, code) => {
  expect(await findRules(file, code)).toEqual([]);
});

it.each([
  ["src/engine/a.ts", "console.log(1);", "no-console"],
  ["src/engine/a.ts", "process.exitCode = 1;", "no-restricted-globals"],
  ["src/engine/a.ts", 'import "node:process";', "no-restricted-imports"],
  ["src/engine/a.ts", 'export { writeFileSync } from "node:fs";', "no-restricted-imports"],
  ["src/cli/a.ts", 'export { writeFileSync } from "node:fs";', "no-restricted-imports"],
])("refuses in %s: %s", async (file, code, rule) => {
  expect(await findRules(file, code)).toEqual([rule]);
});

async function findRules(file: string, code: string): Promise<(string | null)[]> {
  const results = await eslint.lintText(`${code}\n`, { filePath: join(root, file) });
  return results.flatMap(({ messages }) => messages.map(({ ruleId }) => ruleId));
}
