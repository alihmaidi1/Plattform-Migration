// Runs the type check and the tests after Claude edits a file they depend on.
// Exit code 2 sends stderr back to Claude; the edit itself is kept.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const input = JSON.parse(readFileSync(0, "utf8"));
const file = relative(root, resolve(root, input.tool_input?.file_path ?? "")).replaceAll("\\", "/");

const checked =
  /^(src|tests|fixtures|templates)\/|^(package|tsconfig[^/]*)\.json$|^vitest\.config\.ts$/;
if (!checked.test(file)) process.exit(0);

if (!existsSync(resolve(root, "node_modules"))) {
  console.error("Not checked: dependencies are missing. Run `npm ci`.");
  process.exit(2);
}

// The tools are started through node, not npx, so this also works on Windows.
const checks = [
  ["Type check", ["node_modules/typescript/bin/tsc"]],
  ["Tests", ["node_modules/vitest/vitest.mjs", "run"]],
];
for (const [name, args] of checks) {
  const result = spawnSync(process.execPath, args, { cwd: root, encoding: "utf8" });
  if (result.status !== 0) {
    console.error(
      `${name} failed after editing ${file}:\n${result.stdout ?? ""}${result.stderr ?? ""}`,
    );
    process.exit(2);
  }
}
