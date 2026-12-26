import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

/** Builds the command once before the tests. TypeScript is started without npm, so this also works on Windows. */
export default function build(): void {
  const args = [resolve(root, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.build.json"];
  const run = spawnSync(process.execPath, args, { cwd: root, encoding: "utf8" });
  if (run.status !== 0) throw new Error(`The build failed:\n${run.stdout}${run.stderr}`);
}
