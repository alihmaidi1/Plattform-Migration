import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { afterEach, beforeEach, expect, it } from "vitest";
import { analyzeProject } from "../../src/analysis/index.js";
import { run } from "../cli/run.js";
import { HTTP_METHODS } from "../../src/models/index.js";
import { acceptedDifferences } from "./accepted-differences.js";
import { bodyFiles, bodyRequests } from "./body-values.js";
import { changeFiles, changeRequests } from "./change-values.js";
import { dtoFiles, dtoRequests } from "./dto-values.js";
import { type Answers, findDifferences } from "./find-differences.js";
import { hardValuesApp } from "./hard-values.js";
import { helperFiles, helperRequests } from "./helper-values.js";
import { functionFiles, functionRequests } from "./project-functions.js";
import { listFiles, listRequests } from "./list-values.js";
import { middlewareFiles, middlewareRequests } from "./middleware-values.js";
import { requestValues, requestValuesApp } from "./request-values.js";
import {
  type Observed,
  observe,
  type Request,
  runCommand,
  startAspNet,
  startExpress,
} from "./servers.js";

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

/** Copies a fixture to a folder with the packages of `hello-api`, and returns its app. */
function copyWithPackages(name: string): string {
  const copy = join(folder, name);
  cpSync(join("fixtures", name, "src"), join(copy, "src"), { recursive: true });
  cpSync(join("fixtures", name, "package.json"), join(copy, "package.json"));
  linkPackages(copy);
  return join(copy, "src/app.ts");
}

/** Writes an Express project that uses the packages of the fixture. */
function writeProject(name: string, files: Record<string, string>): string {
  const project = join(folder, name);
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(project, path)), { recursive: true });
    writeFileSync(join(project, path), content);
  }
  // The conversion depends on the version of Express, so it has to be the one that answers here.
  const { dependencies } = JSON.parse(readFileSync(join(fixture, "package.json"), "utf8")) as {
    dependencies: Record<string, string>;
  };
  writeFileSync(join(project, "package.json"), JSON.stringify({ type: "module", dependencies }));
  linkPackages(project);
  return project;
}

function linkPackages(project: string): void {
  // "junction" lets Windows create the link without administrator rights.
  symlinkSync(resolve(fixture, "node_modules"), join(project, "node_modules"), "junction");
}

/** Sends each request to both servers. */
async function compare(app: string, dll: string, requests: readonly Request[]): Promise<Answers[]> {
  const source = await startExpress(app);
  try {
    const target = await startAspNet(dll);
    try {
      const answers: Answers[] = [];
      for (const request of requests) {
        answers.push({
          request,
          source: await observe(source, request),
          target: await observe(target, request),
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

it.each([
  ["hello-api", "HelloApi", 4],
  ["student-crud", "StudentCrud", 22],
])("answers like %s", async (name, target, count) => {
  const expected = JSON.parse(
    readFileSync(join("fixtures", name, "expected/requests.json"), "utf8"),
  ) as (Observed & Request)[];
  const dll = await buildTarget(join("fixtures", name), target);
  const answers = await compare(copyWithPackages(name), dll, expected);
  expect(answers).toHaveLength(count);
  for (const [index, { source }] of answers.entries()) {
    expect(expected[index]).toMatchObject(source);
  }
  expect(findDifferences(answers, acceptedDifferences[name])).toEqual([]);
});

it("leaves broken and unusual bodies to ASP.NET Core when every body has a class", async () => {
  const dll = await buildTarget("fixtures/student-crud", "StudentCrud");
  const accepted = acceptedDifferences["broken and unusual bodies"] ?? [];
  const requests: Request[] = accepted.map(({ request }) => request);
  // A packed body is read as in Express. It stands behind the ones above, which change the next ID.
  const packed = gzipSync('{"name":"Packed","age":5}');
  const headers = { "content-type": "application/json", "content-encoding": "gzip" };
  requests.splice(7, 0, { method: "POST", path: "/students", sent: packed, headers });
  const answers = await compare(copyWithPackages("student-crud"), dll, requests);
  expect(findDifferences(answers, accepted)).toEqual([]);
});

it("answers 404 to HEAD and OPTIONS, a documented difference", async () => {
  const dll = await buildTarget(fixture, "HelloApi");
  const accepted = acceptedDifferences["HEAD and OPTIONS"] ?? [];
  const requests = accepted.map(({ request }) => request);
  expect(requests.map(({ method }) => method)).toEqual(["HEAD", "OPTIONS"]);
  const answers = await compare(join(fixture, "src/app.ts"), dll, requests);
  expect(findDifferences(answers, accepted)).toEqual([]);
});

it.each([
  ["uses values of the path and the query", { "app.ts": requestValuesApp }, requestValues],
  ["has functions in other files", functionFiles, functionRequests],
])("answers like an app that %s", async (name, files, requests) => {
  const project = writeProject("query-values", files);
  expect(analyzeProject(project).diagnostics).toEqual([]);
  const dll = await buildTarget(project, "AppQueryValues");
  const answers = await compare(join(project, "app.ts"), dll, requests);
  expect(findDifferences(answers, acceptedDifferences[name])).toEqual([]);
});

it.each([
  ["reads JSON bodies", bodyFiles, bodyRequests],
  ["reads bodies into classes", dtoFiles, dtoRequests],
  ["keeps lists in memory", listFiles, listRequests],
  ["changes its lists", changeFiles, changeRequests],
  ["has its own middleware", middlewareFiles, middlewareRequests],
  ["gives req and res to its functions", helperFiles, helperRequests],
])("answers like an app that %s", async (name, files, requests) => {
  const project = writeProject("body-values", files);
  expect(analyzeProject(project).diagnostics).toEqual([]);
  const dll = await buildTarget(project, "BodyValues");
  const answers = await compare(join(project, "app.ts"), dll, requests);
  expect(findDifferences(answers, acceptedDifferences[name])).toEqual([]);
});

it("answers like an app with unusual names and values", async () => {
  const project = writeProject("http-get", { "app.ts": hardValuesApp });
  const { routes, diagnostics } = analyzeProject(project);
  expect(diagnostics).toEqual([]);

  const dll = await buildTarget(project, "HttpGet");
  const converted: Request[] = routes.flatMap(({ method, path }) => [
    { method, path },
    { method, path: path.toUpperCase() },
    // Without express.json(), Express does not read the body.
    ...(method === "GET" ? [] : [{ method, path, sent: "{ broken" }]),
  ]);
  const known = new Set(routes.map(({ method, path }) => `${method} ${path}`));
  const missing: Request[] = [...routes.map(({ path }) => path), "/unknown", "/unknown/file.json"]
    .flatMap((path) => HTTP_METHODS.map((method) => ({ method, path })))
    .filter(({ method, path }) => !known.has(`${method} ${path}`));
  const app = join(project, "app.ts");
  const answers = await compare(app, dll, [...converted, ...missing]);
  for (const { request, source, target } of answers.slice(0, converted.length)) {
    expect({ request, ...target }).toEqual({ request, ...source });
  }
  // The body of these differs: Express sends an HTML page.
  for (const { request, source, target } of answers.slice(converted.length)) {
    expect({ request, status: target.status }).toEqual({ request, status: source.status });
    expect(source.status).toBe(404);
  }
});
