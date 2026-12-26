import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { runScan } from "../../src/engine/index.js";

// Nothing can be forbidden to root. The checks on Windows run as an administrator, who could still read a folder and
// a file that icacls had denied to everyone.
const readsEverything = process.platform === "win32" || process.getuid?.() === 0;
const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

const PROJECT = {
  dependencies: { express: "^5.1.0" },
  devDependencies: { typescript: "~5.9.2" },
};

it.each<[string, Record<string, string>, string | undefined]>([
  ["the usual form", { "package.json": JSON.stringify(PROJECT) }, "~5.9.2"],
  ["a byte order mark", { "package.json": `\ufeff${JSON.stringify(PROJECT)}` }, "~5.9.2"],
  [
    "line endings of Windows",
    { "package.json": JSON.stringify(PROJECT, null, 2).replaceAll("\n", "\r\n") },
    "~5.9.2",
  ],
  [
    "both packages in dependencies",
    { "package.json": '{ "dependencies": { "express": "^5.1.0", "typescript": "5.0.0" } }' },
    "5.0.0",
  ],
  [
    "both packages in devDependencies",
    { "package.json": '{ "devDependencies": { "express": "^5.1.0", "typescript": "5.0.0" } }' },
    "5.0.0",
  ],
  [
    "Express in peerDependencies",
    {
      "package.json":
        '{ "peerDependencies": { "express": "^5.1.0" }, "devDependencies": { "typescript": "5.0.0" } }',
    },
    "5.0.0",
  ],
  [
    "a package in both lists, where npm takes the one of dependencies",
    {
      "package.json": JSON.stringify({
        dependencies: { express: "^5.1.0", typescript: "5.0.0" },
        devDependencies: { express: "4.0.0", typescript: "4.0.0" },
      }),
    },
    "5.0.0",
  ],
  [
    "only a tsconfig.json for TypeScript",
    { "package.json": '{ "dependencies": { "express": "^5.1.0" } }', "tsconfig.json": "{}" },
    undefined,
  ],
])("accepts a project with %s", (_, files, typescriptVersion) => {
  expect(scan(createFolder(files))).toEqual({
    ok: true,
    value: { expressVersion: "^5.1.0", typescriptVersion },
  });
});

it("accepts a path with a space and Arabic letters", () => {
  const source = join(createFolder({}), "my متجر");
  mkdirSync(source);
  writeFileSync(join(source, "package.json"), JSON.stringify(PROJECT));

  expect(scan(source).ok).toBe(true);
});

it("reports a missing folder with the path", () => {
  const source = join(createFolder({}), "shpo");

  expect(runScan({ source })).toEqual({
    ok: false,
    problem: { what: "folder not found.", values: [source], next: "Check the path and try again." },
  });
});

it("reports a file that is given instead of a folder", () => {
  const source = join(createFolder({ "package.json": JSON.stringify(PROJECT) }), "package.json");

  expect(runScan({ source })).toEqual({
    ok: false,
    problem: {
      what: "this is a file, not a folder.",
      values: [source],
      next: "Give the folder that holds the package.json of the project.",
    },
  });
});

it("reports a folder without package.json, even when one is further inside", () => {
  const source = createFolder({ "tsconfig.json": "{}" });
  mkdirSync(join(source, "api"));
  writeFileSync(join(source, "api", "package.json"), JSON.stringify(PROJECT));

  expect(scan(source)).toEqual(noPackage(source));
});

it("reports a folder with the name package.json as a missing file", () => {
  const source = createFolder({});
  mkdirSync(join(source, "package.json"));

  expect(scan(source)).toEqual(noPackage(source));
});

it("reports a path that the system refuses with the reason", () => {
  // Linux finds the name too long. Windows only says that there is no such folder.
  const source = join(createFolder({}), "a".repeat(300));
  const result = runScan({ source });
  if (process.platform === "win32") {
    expect(result).toMatchObject({ ok: false, problem: { what: "folder not found." } });
    return;
  }
  expect(result).toEqual({
    ok: false,
    problem: {
      what: "the system could not read this folder.",
      values: [source, `ENAMETOOLONG: name too long, stat '${source}'`],
      next: "Check the path and the disk, and try again.",
    },
  });
});

it.each([
  ["", ""],
  ["const name = 1;", ""],
  ['{\n  "dependencies": {\n    "express": "^5.1.0",\n  }\n}', ":4"],
])("reports invalid JSON %j, with the line when it is known", (text, line) => {
  const source = createFolder({ "package.json": text });

  expect(scan(source)).toEqual({
    ok: false,
    problem: {
      what: "package.json cannot be read, because it is not valid JSON.",
      values: [`${join(source, "package.json")}${line}`],
      next: "Correct the file and try again.",
    },
  });
});

it.each([
  ["[]", "the whole content"],
  ["null", "the whole content"],
  ['{ "dependencies": ["express"] }', "dependencies"],
  ['{ "dependencies": { "express": 5 } }', "dependencies > express"],
])("names the wrong entry in %s", (text, entry) => {
  const source = createFolder({ "package.json": text });

  expect(scan(source)).toEqual({
    ok: false,
    problem: {
      what: "package.json has an entry of the wrong kind.",
      values: [join(source, "package.json"), entry],
      next: "Correct this entry and try again.",
    },
  });
});

it.each([
  ["no packages", {}],
  ["only packages with a similar name", { "@types/express": "5.0.0", "express-session": "1.0.0" }],
])("reports a project that lists %s as one without Express", (_, dependencies) => {
  const text = JSON.stringify({
    name: "express",
    dependencies,
    devDependencies: { typescript: "5" },
  });
  const source = createFolder({ "package.json": text });

  expect(scan(source)).toEqual({
    ok: false,
    problem: {
      what: "this is not an Express project, because its package.json does not list express.",
      values: [join(source, "package.json")],
      next: "If the Express project is in a folder further inside, give that folder.",
    },
  });
});

it("reports a project without a sign of TypeScript", () => {
  const text = '{ "dependencies": { "express": "^5.1.0", "typescript-eslint": "8.0.0" } }';
  const source = createFolder({ "package.json": text, "jsconfig.json": "{}" });

  expect(scan(source)).toEqual({
    ok: false,
    problem: {
      what: "found no sign of TypeScript in this project.",
      values: [source],
      next:
        "fmigration reads only projects written in TypeScript. If this is one,\n" +
        "add a tsconfig.json, or typescript to its package.json, and try again.",
    },
  });
});

it.skipIf(readsEverything)(
  "reports a folder that may not be read (not as root or on Windows)",
  () => {
    const source = createFolder({ "package.json": JSON.stringify(PROJECT) });
    chmodSync(source, 0o000);
    try {
      expect(runScan({ source })).toEqual(noPermission("folder", source));
    } finally {
      chmodSync(source, 0o700);
    }
  },
);

it.skipIf(readsEverything)(
  "reports a file that may not be read (not as root or on Windows)",
  () => {
    const source = createFolder({ "package.json": JSON.stringify(PROJECT) });
    const file = join(source, "package.json");
    chmodSync(file, 0o000);
    try {
      expect(runScan({ source })).toEqual(noPermission("file", file));
    } finally {
      chmodSync(file, 0o600);
    }
  },
);

function noPackage(source: string) {
  return {
    ok: false,
    problem: {
      what: "there is no package.json in this folder.",
      values: [source],
      next: "Give the folder that holds the package.json of the project.",
    },
  };
}

function noPermission(kind: string, path: string) {
  return {
    ok: false,
    problem: {
      what: `no permission to read this ${kind}.`,
      values: [path],
      next: "Allow your user to read it and try again.",
    },
  };
}

function createFolder(files: Record<string, string>): string {
  const folder = mkdtempSync(join(tmpdir(), "scan-"));
  folders.push(folder);
  for (const [name, text] of Object.entries(files)) writeFileSync(join(folder, name), text);
  return folder;
}

/** Every scan here also proves that the source project stays as it was. */
function scan(source: string) {
  const before = describeFolder(source);
  const result = runScan({ source });
  expect(describeFolder(source)).toEqual(before);
  return result;
}

function describeFolder(folder: string) {
  return readdirSync(folder, { recursive: true, encoding: "utf8" }).map((name) => {
    const path = join(folder, name);
    const found = statSync(path);
    return [name, found.mtimeMs, found.isFile() ? readFileSync(path, "utf8") : "folder"];
  });
}
