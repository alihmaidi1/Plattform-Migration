import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { run } from "./run.js";

describe("migration command", () => {
  it("prints the version from package.json", async () => {
    const { version } = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
    expect(await run("--version")).toEqual({ exitCode: 0, stdout: `${version}\n`, stderr: "" });
  });

  it("prints help when called without arguments", async () => {
    const result = await run();
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("Usage: migration");
  });

  it("fails on a command that does not exist", async () => {
    const result = await run("no-such-command");
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("error:");
  });
});
