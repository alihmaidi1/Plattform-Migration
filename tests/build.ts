import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  interface ProvidedContext {
    /** The file that `npm publish` would send. */
    packedFile: string;
  }
}

/** Packs the tool once before the tests, as publishing does. This also builds the command. */
export default function build(project: TestProject): () => void {
  const folder = mkdtempSync(join(tmpdir(), "packed-"));
  // One text with a shell, because npm is a script on Windows. The build is a script too, which a user of npm can turn off.
  const run = spawnSync(`npm pack --ignore-scripts=false --pack-destination "${folder}"`, {
    cwd: resolve(import.meta.dirname, ".."),
    encoding: "utf8",
    shell: true,
  });
  const [file] = readdirSync(folder);
  if (run.status !== 0 || file === undefined) {
    throw new Error(`Packing the tool failed:\n${run.stdout}${run.stderr}`);
  }
  project.provide("packedFile", join(folder, file));
  return () => {
    rmSync(folder, { recursive: true, force: true });
  };
}
