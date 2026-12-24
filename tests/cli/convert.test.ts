import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hashFiles } from "../hash-files.js";
import { run } from "./run.js";

const fixture = "fixtures/hello-api";
let folder = "";
let output = "";

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "migration-convert-"));
  output = join(folder, "output");
});
afterEach(() => {
  rmSync(folder, { recursive: true });
});

function writeSource(app: string): string {
  const source = join(folder, "source");
  mkdirSync(source);
  writeFileSync(join(source, "app.ts"), app);
  return source;
}

function readFiles(path: string) {
  return readdirSync(path, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => readFileSync(join(entry.parentPath, entry.name), "utf8"));
}

describe("migration convert", () => {
  it("writes the project and reports every route", async () => {
    const before = hashFiles(fixture);
    const { exitCode, stdout, stderr } = await run("convert", fixture, output);
    expect({ exitCode, stderr }).toEqual({ exitCode: 0, stderr: "" });
    expect(readdirSync(output, { recursive: true }).map(String).sort()).toEqual([
      "Controllers",
      join("Controllers", "HelloController.cs"),
      join("Controllers", "MaintenanceController.cs"),
      "HelloApi.csproj",
      "Program.cs",
      "Support",
      join("Support", "KeepBlankText.cs"),
    ]);
    expect(stdout).toContain("GET /hello  (src/app.ts:6)");
    expect(stdout).toContain("POST /hello  (src/app.ts:23)");
    const expected = JSON.parse(readFileSync(join(fixture, "expected/report.json"), "utf8")) as {
      code: string;
      message: string;
      source: { file: string; line: number };
    }[];
    for (const { code, message, source } of expected) {
      expect(stdout).toContain(`${source.file}:${String(source.line)}  ${code}\n    ${message}`);
    }
    expect(hashFiles(fixture)).toEqual(before);
  });

  it("gives the same files every time", async () => {
    await run("convert", fixture, output);
    await run("convert", fixture, join(folder, "second"));
    expect(readFiles(join(folder, "second"))).toEqual(readFiles(output));
  });

  it("names the types that a body must have", async () => {
    const source = writeSource(`import express from "express";
const app = express();
app.use(express.json());
app.post("/a", (req, res) => {
  const { name, age } = req.body;
  res.json([name === "x", age === 5]);
});
app.post("/b", (req, res) => res.json(req.body));`);
    const { exitCode, stdout } = await run("convert", source, output);
    expect(exitCode).toBe(0);
    expect(stdout).toContain(`
Read the body into a class with these types, 1 route. ASP.NET Core itself refuses a body that does not fit, with 400 or 415, and a field that is null counts as missing:
  POST /a  (app.ts:4)
    name (text), age (number)
`);
  });

  it("lists the calls of app.use that it converted", async () => {
    const source = writeSource(`import express from "express";
const app = express();
app.use((req, res, next) => next()); // everybody
app.use("/admin", (req, res) => res.status(403).json("closed"));
app.get("/a", (req, res) => res.json(1));`);
    const { exitCode, stdout } = await run("convert", source, output);
    expect(exitCode).toBe(0);
    expect(stdout).toContain(`GET /a  (app.ts:5)

Converted 2 calls of app.use, for these paths and all below them:
  /  (app.ts:3)
  /admin  (app.ts:4)

Not copied from converted routes, 1 comment:
  app.ts:3
`);
  });

  it("reports middleware that stands alone", async () => {
    const source = writeSource(
      `import express from "express";\nconst app = express();\napp.use((req, res) => res.json(1));`,
    );
    const { exitCode, stdout, stderr } = await run("convert", source, output);
    expect(exitCode).toBe(1);
    expect(stdout).toContain("app.ts:3  unsupported-middleware");
    expect(stdout).not.toContain("The project has");
    expect(stderr).toContain("nothing was written");
  });

  it("lists the comments that are not copied", async () => {
    const source = writeSource(
      `import express from "express";\nconst app = express();\n// above\napp.get("/a", (req, res) => res.json(1)); // behind`,
    );
    const { exitCode, stdout } = await run("convert", source, output);
    expect(exitCode).toBe(0);
    expect(stdout).toContain("Not copied from converted routes, 1 comment:\n  app.ts:4\n");
    expect(stdout).not.toContain("Not converted");
    expect(readFiles(output).join("\n")).toContain("    // Source: app.ts:4\n    // above\n");
  });

  it("names the cause in another file, and lists the comments of functions once", async () => {
    const source = writeSource(`import express from "express";
import { known, unknown } from "./rules";
const app = express();
app.get("/a", (req, res) => res.json([known("1"), known("2")]));
app.get("/b", (req, res) => res.json(unknown("1")));
`);
    const rules = `export const known = (id) => id === "1"; // behind\nexport const unknown = (id) => id * 2;\n`;
    writeFileSync(join(source, "rules.ts"), rules);
    const { stdout } = await run("convert", source, output);
    expect(stdout).toContain("  app.ts:5  unsupported-function\n");
    expect(stdout).toContain("\n    The cause is at rules.ts:2.\n");
    expect(stdout).toContain("Not copied from converted routes, 1 comment:\n  rules.ts:1\n");
  });

  it("lists a function with a problem inside, because it may do more", async () => {
    const source = writeSource(`import express from "express";
const app = express();
app.get("/a", (req, res) => res.json(1));
function main() {
  app.get("/b", (req, res) => res.json(1));
  connect();
}
main();
app.get("/c", (req, res) => {
  res.send("c");
});`);
    const { stdout } = await run("convert", source, output);
    expect(stdout).toContain(`Used by the app but not converted, 2 parts:
  function main  (app.ts:4)
  main();  (app.ts:8)

The project has 5 parts: 2 converted, 3 not converted, 0 not used.
`);
  });

  it("gives every part of the project a result", async () => {
    const source = writeSource(`import express from "express";
import { known } from "./rules";
import { startJob } from "./job";
const app = express();
const PORT = 3000;
app.get("/a", known);
app.get("/b", (req, res) => res.json(bad()));
function bad() {
  return Date.now() + more();
}
function more() {
  return 1;
}
startJob();
app.listen(PORT);
`);
    const files = {
      "rules.ts": `export const all = [{ id: 1 }];
export function known(req, res) { res.json(find()); }
const find = () => all.length;
export const never = () => {};
`,
      "job.ts": `export function startJob() {}\n`,
      "email.ts": `export function sendEmail() {}\n`,
    };
    for (const [name, code] of Object.entries(files)) writeFileSync(join(source, name), code);
    const { exitCode, stdout } = await run("convert", source, output);
    expect(exitCode).toBe(0);
    expect(stdout).toContain(`    The cause is at app.ts:9.

Converted with them, 3 parts:
  value all  (rules.ts:1)
  function known  (rules.ts:2)
  function find  (rules.ts:3)

Used by the app but not converted, 5 parts:
  value PORT  (app.ts:5)
  function bad  (app.ts:8)
  function more  (app.ts:11)
  startJob();  (app.ts:14)
  function startJob  (job.ts:1)

Not used by the app, so not converted, 2 parts:
  email.ts
  function never  (rules.ts:4)

The project has 14 parts: 6 converted, 6 not converted, 2 not used.
`);
  });

  it.each([
    ["line endings of Windows", (code: string) => code.replaceAll("\n", "\r\n")],
    ["a byte order mark", (code: string) => `\ufeff${code}`],
    ["other indentation", (code: string) => code.replaceAll("\n  ", "\n\t\t")],
  ])("gives the same result with %s", async (_name, change) => {
    const code = `import express from "express";
const app = express();
/**
 * Above
 *   the route
 */
app.get("/a", (req, res) => {
  // inside
  res.json({ text: "a\\nb", list: [1, 2] });
});
app.post("/b", (req, res) => res.json(1));
`;
    const source = writeSource(code);
    const before = await run("convert", source, output);
    const files = readFiles(output);
    rmSync(output, { recursive: true });
    writeFileSync(join(source, "app.ts"), change(code));
    expect(change(code)).not.toBe(code);
    expect(await run("convert", source, output)).toEqual(before);
    expect(readFiles(output)).toEqual(files);
  });

  it("writes nothing when a file already exists", async () => {
    mkdirSync(output);
    writeFileSync(join(output, "Program.cs"), "mine");
    const { exitCode, stderr } = await run("convert", fixture, output);
    expect(exitCode).toBe(1);
    expect(stderr).toContain("already exist");
    expect(readdirSync(output)).toEqual(["Program.cs"]);
    expect(readFiles(output)).toEqual(["mine"]);
  });

  it("writes nothing when a file has the name of a folder", async () => {
    mkdirSync(output);
    writeFileSync(join(output, "Controllers"), "mine");
    const { exitCode, stderr } = await run("convert", fixture, output);
    expect(exitCode).toBe(1);
    expect(stderr).toContain("Nothing was written");
    expect(readdirSync(output)).toEqual(["Controllers"]);
  });

  it("leaves no files when one of them cannot be written", async () => {
    // The controller would have a file name that no system accepts.
    const long = "b".repeat(300);
    const source = writeSource(
      `import express from "express";\nconst app = express();\napp.get("/a", (req, res) => res.json(1));\napp.get("/${long}", (req, res) => res.json(1));`,
    );
    mkdirSync(output);
    writeFileSync(join(output, "notes.txt"), "mine");
    const { exitCode, stderr } = await run("convert", source, output);
    expect(exitCode).toBe(1);
    expect(stderr).toMatch(/^error: Writing failed, so .* were removed\.\nE/);
    expect(readFiles(output)).toEqual(["mine"]);
  });

  it("keeps other files in the output folder", async () => {
    mkdirSync(output);
    writeFileSync(join(output, "notes.txt"), "mine");
    expect((await run("convert", fixture, output)).exitCode).toBe(0);
    expect(readFileSync(join(output, "notes.txt"), "utf8")).toBe("mine");
  });

  it("stops when the source folder does not exist", async () => {
    const { exitCode, stderr } = await run("convert", join(folder, "missing"), output);
    expect(exitCode).toBe(1);
    expect(stderr).toMatch(/^error: The source folder does not exist: .*missing\n$/);
  });

  // Neither root nor Windows is stopped by these permissions.
  it.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
    "stops when a source file cannot be read",
    async () => {
      const source = writeSource("let a = 1;");
      chmodSync(join(source, "app.ts"), 0);
      const { exitCode, stderr } = await run("convert", source, output);
      expect(exitCode).toBe(1);
      expect(stderr).toMatch(/^error: Nothing was written.*\nEACCES: .*app\.ts/);
    },
  );

  it("stops when the output is a file", async () => {
    writeFileSync(output, "mine");
    const { exitCode, stderr } = await run("convert", fixture, output);
    expect(exitCode).toBe(1);
    expect(stderr).toContain("not a folder");
  });

  it("explains that a folder has no Express routes", async () => {
    const { exitCode, stdout, stderr } = await run("convert", writeSource("let a = 1;"), output);
    expect({ exitCode, stdout }).toEqual({ exitCode: 1, stdout: "" });
    expect(stderr).toContain("No Express routes were found");
    expect(readdirSync(folder)).toEqual(["source"]);
  });

  it("reports the problems but writes nothing when no route can be converted", async () => {
    const source = writeSource(
      `import express from "express";\nconst app = express();\napp.get("/~a", (req, res) => res.json(1));\napp.post("/a", f);`,
    );
    const { exitCode, stdout, stderr } = await run("convert", source, output);
    expect(exitCode).toBe(1);
    expect(stdout).toMatch(
      /app\.ts:3 {2}unsupported-by-target[^]*app\.ts:4 {2}unsupported-route-handler/,
    );
    expect(stderr).toContain("nothing was written");
    expect(readdirSync(folder)).toEqual(["source"]);
  });

  describe("never writes to the source", () => {
    const app = `import express from "express";\nconst app = express();\napp.get("/a", (req, res) => res.json(1));`;

    it.each([
      ["the source itself", "source"],
      ["a folder inside it", "source/new/output"],
      ["the folder around it", "."],
      ["a link to it", "link/output"],
      ["a folder whose Controllers is a link to it", "linked"],
    ])("when the output is %s", async (_name, path) => {
      const source = writeSource(app);
      symlinkSync(source, join(folder, "link"), "junction");
      mkdirSync(join(folder, "linked"));
      symlinkSync(source, join(folder, "linked/Controllers"), "junction");
      const { exitCode, stderr } = await run("convert", source, join(folder, path));
      expect(exitCode).toBe(1);
      expect(stderr).toContain("must not contain each other");
      expect(readdirSync(source)).toEqual(["app.ts"]);
      expect(readdirSync(join(folder, "linked"))).toEqual(["Controllers"]);
    });
  });
});
