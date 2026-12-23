import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { analyzeProject } from "../../src/analysis/index.js";
import { run } from "../cli/run.js";
import { hardValuesApp } from "./hard-values.js";
import { type Observed, observe, runCommand, startAspNet, startExpress } from "./servers.js";

const fixture = "fixtures/hello-api";
let folder = "";

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "migration-e2e-"));
});
afterEach(() => {
  rmSync(folder, { recursive: true });
});

/** Converts and builds a project, and returns the path of the program. */
async function buildTarget(source: string, name: string): Promise<string> {
  const output = join(folder, "output");
  const { exitCode, stderr } = await run("convert", source, output);
  expect({ exitCode, stderr }).toEqual({ exitCode: 0, stderr: "" });
  const bin = join(folder, "bin");
  await runCommand("dotnet", "build", output, "-warnaserror", "-o", bin);
  await runCommand("dotnet", "format", output, "--verify-no-changes", "--no-restore");
  return join(bin, `${name}.dll`);
}

/** Sends each path to both servers. */
async function compare(app: string, dll: string, paths: readonly string[]) {
  const source = await startExpress(app);
  try {
    const target = await startAspNet(dll);
    try {
      const answers: { path: string; source: Observed; target: Observed }[] = [];
      for (const path of paths) {
        answers.push({
          path,
          source: await observe(source, path),
          target: await observe(target, path),
        });
      }
      return answers;
    } finally {
      await target.stop();
    }
  } finally {
    await source.stop();
  }
}

it("answers like hello-api", async () => {
  const expected = JSON.parse(
    readFileSync(join(fixture, "expected/requests.json"), "utf8"),
  ) as (Observed & {
    path: string;
  })[];
  const dll = await buildTarget(fixture, "HelloApi");
  const answers = await compare(
    join(fixture, "src/app.ts"),
    dll,
    expected.map(({ path }) => path),
  );
  expect(answers).toHaveLength(2);
  for (const [index, { source, target }] of answers.entries()) {
    expect(expected[index]).toMatchObject(source);
    expect(target).toEqual(source);
  }
});

it("answers like an app with unusual names and values", async () => {
  const project = join(folder, "http-get");
  mkdirSync(project);
  writeFileSync(join(project, "app.ts"), hardValuesApp);
  writeFileSync(join(project, "package.json"), `{ "type": "module" }`);
  // "junction" lets Windows create the link without administrator rights.
  symlinkSync(resolve(fixture, "node_modules"), join(project, "node_modules"), "junction");
  const { routes, diagnostics } = analyzeProject(project);
  expect(diagnostics).toEqual([]);

  const dll = await buildTarget(project, "HttpGet");
  const paths = routes.flatMap(({ path }) => [path, path.toUpperCase()]);
  for (const { path, source, target } of await compare(join(project, "app.ts"), dll, paths)) {
    expect({ path, ...target }).toEqual({ path, ...source });
  }
});
