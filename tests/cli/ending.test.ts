import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  openSync,
  closeSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const command = join(root, "dist/cli/index.js");
const REPORT_PAGE = "https://github.com/alihmaidi1/Plattform-Migration/issues";
const FAULT =
  "Error: fmigration itself has a fault. This is not your mistake, and nothing was written.\n";
const ASK_FOR_DETAILS = `\nAdd --debug to the command to see the details, and please report them:\n  ${REPORT_PAGE}\n`;

let shop = "";

beforeAll(() => {
  shop = mkdtempSync(join(tmpdir(), "ending-"));
  const packages = { express: "^5.1.0", typescript: "~5.9.2" };
  writeFileSync(join(shop, "package.json"), JSON.stringify({ dependencies: packages }));
});

afterAll(() => {
  rmSync(shop, { recursive: true, force: true });
});

it("stops at once with Ctrl+C, which a terminal sends to both processes", async () => {
  await expectStop("everyone");
});

it.skipIf(process.platform === "win32")(
  "stops at once when only the command is told to (Windows always tells both processes)",
  async () => {
    await expectStop("command");
  },
);

it.skipIf(process.platform === "win32")(
  "takes an engine that Ctrl+C ended first for a stop (Windows has no signal to try this with)",
  async () => {
    const { end } = start('fs.readdirSync = () => process.kill(process.pid, "SIGINT");');

    expect(await end).toEqual({
      code: 130,
      output: "",
      errors: "Stopped. Nothing was written.\n",
    });
  },
);

async function expectStop(receiver: Receiver): Promise<void> {
  // The engine never comes back from reading the folder, as with a network drive that does not answer.
  const marker = join(shop, `reading-${receiver}`);
  const hang = `fs.readdirSync = () => {
    fs.writeFileSync(${JSON.stringify(marker)}, String(process.pid));
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0);
  };`;

  const ended =
    process.platform === "win32"
      ? await stopOnWindows(hang, marker)
      : await stopOnLinux(hang, marker, receiver);

  expect(ended).toEqual({ code: 130, output: "", errors: "Stopped. Nothing was written.\n" });
  const engineId = readProcessId(marker);
  await vi.waitFor(() => expect(isRunning(engineId)).toBe(false), { timeout: 5_000 });
}

it("says that a fault of the engine is not the user's mistake", async () => {
  expect(await start(BREAK_ENGINE).end).toEqual({
    code: 1,
    output: "",
    errors: `${FAULT}  the shelf is empty\n${ASK_FOR_DETAILS}`,
  });
});

it("shows where the fault is with --debug", async () => {
  const { code, output, errors } = await start(BREAK_ENGINE, ["--debug"]).end;

  expect({ code, output }).toEqual({ code: 1, output: "" });
  expect(errors.startsWith(`${FAULT}  TypeError: the shelf is empty\n      at `)).toBe(true);
  expect(errors).toContain("read-file-names.js");
  expect(errors).toContain("[cause]: Error: nobody filled it");
  expect(errors.endsWith(`\n\nPlease report it with these details:\n  ${REPORT_PAGE}\n`)).toBe(
    true,
  );
});

// Node.js reads the files of the program with the same function.
const BREAK_OWN_PACKAGE = `
  const { readFileSync } = fs;
  fs.readFileSync = (file, ...others) =>
    file instanceof URL && file.href.endsWith("/package.json") ? "{}" : readFileSync(file, ...others);`;

it("reports a fault that comes before the command is read", async () => {
  expect(await start(BREAK_OWN_PACKAGE).end).toEqual({
    code: 1,
    output: "",
    errors: `${FAULT}  package.json of fmigration has no version or engines\n${ASK_FOR_DETAILS}`,
  });
});

it("does not wait for an engine that ended without an answer", async () => {
  expect(await start("fs.readdirSync = () => process.exit(7);").end).toEqual({
    code: 1,
    output: "",
    errors: `${FAULT}  the engine ended without an answer (7)\n${ASK_FOR_DETAILS}`,
  });
});

it("shows no difference with --debug when there is no fault", async () => {
  const plain = await start("").end;

  expect(plain.code).toBe(0);
  expect(await start("", ["--debug"]).end).toEqual(plain);
});

it("ends quietly when the reader closes the output early", async () => {
  const { program, end } = start("");
  program.stdout.destroy();

  expect(await end).toEqual({ code: 0, output: "", errors: "" });
});

it.skipIf(process.platform !== "linux")(
  "does not call a report that could not be written a success (only Linux has /dev/full)",
  () => {
    const full = openSync("/dev/full", "w");
    const { status, stderr } = spawnSync(process.execPath, [command, "scan", shop], {
      stdio: ["ignore", full, "pipe"],
      encoding: "utf8",
    });
    closeSync(full);

    expect(status).toBe(1);
    expect(stderr).toBe(
      "Error: the output could not be written.\n  ENOSPC: no space left on device, write\n\n" +
        "Check the place that the output goes to and run the command again.\n",
    );
  },
);

type Receiver = "everyone" | "command";

const BREAK_ENGINE = `fs.readdirSync = () => {
  throw new TypeError("the shelf is empty", { cause: new Error("nobody filled it") });
};`;

/** Starts `scan` of the built command. */
function start(change: string, options: readonly string[] = []) {
  const program = spawn(process.execPath, listArguments(change, options), {
    stdio: ["ignore", "pipe", "pipe"],
    // A group of its own, so that Ctrl+C can reach both processes of the command without the tests.
    detached: process.platform !== "win32",
  });
  return { program, end: waitForEnd(program) };
}

/** `change` first replaces functions of the disk, also in the process of the engine. */
function listArguments(change: string, options: readonly string[]): string[] {
  const prepare = `
    import fs from "node:fs";
    import { syncBuiltinESMExports } from "node:module";
    ${change}
    syncBuiltinESMExports();`;
  const preload = `--import=data:text/javascript,${encodeURIComponent(prepare)}`;
  return [preload, command, "scan", shop, ...options];
}

async function stopOnLinux(change: string, marker: string, receiver: Receiver) {
  const { program, end } = start(change);
  await vi.waitFor(() => readProcessId(marker), { timeout: 20_000 });
  if (program.pid === undefined) throw new Error("The command did not start");
  process.kill(receiver === "everyone" ? -program.pid : program.pid, "SIGINT");
  return end;
}

/** Node.js cannot press Ctrl+C on Windows. There, `kill` ends a program without asking it. */
async function stopOnWindows(change: string, marker: string) {
  const script = join(import.meta.dirname, "press-ctrl-c.ps1");
  const args = ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, marker];
  const program = spawn("powershell.exe", args, {
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      NODE_PROGRAM: process.execPath,
      NODE_ARGUMENTS: listArguments(change, [])
        .map((argument) => `"${argument}"`)
        .join(" "),
    },
    // Gives it a console of its own, so that Ctrl+C does not reach the tests.
    windowsHide: true,
  });
  return waitForEnd(program);
}

async function waitForEnd(program: ChildProcess) {
  let output = "";
  let errors = "";
  program.stdout?.setEncoding("utf8").on("data", (part: string) => (output += part));
  program.stderr?.setEncoding("utf8").on("data", (part: string) => (errors += part));
  const code = await new Promise<number | null>((done) => program.once("close", done));
  return { code, output, errors };
}

function readProcessId(marker: string): number {
  const id = existsSync(marker) ? Number(readFileSync(marker, "utf8")) : 0;
  if (id === 0) throw new Error("The engine is not reading yet");
  return id;
}

function isRunning(id: number): boolean {
  try {
    process.kill(id, 0);
    return true;
  } catch {
    return false;
  }
}
