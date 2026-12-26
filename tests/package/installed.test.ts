import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, expect, inject, it } from "vitest";

const onWindows = process.platform === "win32";
const FOUND =
  "Express project, written in TypeScript.\n  express     ^5.1.0\n  typescript  ~5.9.2\n";

let work = "";
let installed = "";
let command = "";

// Installs the packed tool as `npm install -g fmigration` does, for a user with an Arabic name.
beforeAll(() => {
  work = realpathSync.native(mkdtempSync(join(tmpdir(), "installed-")));
  const place = join(work, "علي حميدي");
  mkdirSync(place);
  const { code, errors } = run(
    `npm install --global --prefer-offline --prefix "${place}" "${inject("packedFile")}"`,
  );
  if (code !== 0) throw new Error(`Installing the tool failed:\n${errors}`);
  installed = join(place, onWindows ? "" : "lib", "node_modules", "fmigration");
  command = join(place, onWindows ? "fmigration.cmd" : "bin/fmigration");

  const packages = { express: "^5.1.0", typescript: "~5.9.2" };
  for (const folder of ["my shop", "متجر"]) {
    mkdirSync(join(work, folder));
    writeFileSync(join(work, folder, "package.json"), JSON.stringify({ dependencies: packages }));
  }
}, 120_000);

afterAll(() => {
  rmSync(work, { recursive: true, force: true });
});

it("holds only what a user needs", () => {
  // npm puts the packages that the tool needs into node_modules while installing.
  const files = readdirSync(installed).filter((name) => name !== "node_modules");

  expect(files.sort()).toEqual(["CHANGELOG.md", "LICENSE", "README.md", "dist", "package.json"]);
});

it("holds the built form of every source file and nothing older", () => {
  const source = resolve(import.meta.dirname, "../../src");
  const expected = listFiles(source)
    .filter((file) => file.endsWith(".ts"))
    .map((file) => file.replace(/\.ts$/, ".js"));

  expect(listFiles(join(installed, "dist"))).toEqual(expected);
});

it.each(["my shop", "متجر"])("scans the folder %j by its relative path", (folder) => {
  expect(run(`"${command}" scan "./${folder}"`)).toEqual({ code: 0, output: FOUND, errors: "" });
});

it.each(["my shop", "متجر"])("scans the folder %j by its full path", (folder) => {
  const path = join(work, folder);

  expect(run(`"${command}" scan "${path}"`)).toEqual({ code: 0, output: FOUND, errors: "" });
});

it("shows a full path as the system writes it and ends with 1", () => {
  const path = join(work, "متجر", "my part");

  expect(run(`"${command}" scan "${path}"`)).toEqual({
    code: 1,
    output: "",
    errors: `Error: folder not found.\n  ${path}\n\nCheck the path and try again.\n`,
  });
});

it("ends with 2 for a wrong command", () => {
  expect(run(`"${command}" scna`).code).toBe(2);
});

function listFiles(folder: string): string[] {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(folder.length + 1))
    .sort();
}

/** Uses the shell of the system, because npm and the installed command are scripts on Windows. */
function run(line: string) {
  const { status, stdout, stderr } = spawnSync(line, { cwd: work, encoding: "utf8", shell: true });
  return { code: status, output: stdout, errors: stderr };
}
