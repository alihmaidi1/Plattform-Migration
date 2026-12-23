import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { text } from "node:stream/consumers";
import { afterEach, beforeEach, expect, it } from "vitest";

let folder = "";

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "migration-command-"));
});
afterEach(() => {
  rmSync(folder, { recursive: true });
});

/** Starts the built command as its own program, as a user does. */
function start(...args: string[]) {
  return spawn(process.execPath, ["dist/cli/index.js", ...args], {
    stdio: ["ignore", "pipe", "pipe"],
  });
}

async function waitForEnd(child: ReturnType<typeof start>) {
  const [stderr] = await Promise.all([text(child.stderr), once(child, "close")]);
  return { exitCode: child.exitCode, stderr };
}

it("prints the version", async () => {
  const { version } = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
  expect(await text(start("--version").stdout)).toBe(`${version}\n`);
});

it("ends well when the reader of the output leaves early", async () => {
  const output = join(folder, "output");
  const child = start("convert", "fixtures/hello-api", output);
  child.stdout.destroy();
  const { exitCode, stderr } = await waitForEnd(child);
  expect({ exitCode, stderr }).toEqual({ exitCode: 0, stderr: "" });
  expect(existsSync(join(output, "Program.cs"))).toBe(true);
});

it("ends with code 2 and names the file when the tool itself fails", async () => {
  // The parser calls itself for each level and runs out of stack.
  const nested = "[".repeat(5000) + "]".repeat(5000);
  writeFileSync(join(folder, "deep.ts"), `export const a = ${nested};`);
  const child = start("convert", folder, `${folder}-output`);
  const { exitCode, stderr } = await waitForEnd(child);
  expect(exitCode).toBe(2);
  expect(stderr).toMatch(/^error: The tool failed\..*\n.*Reading .*deep\.ts failed\./);
});
