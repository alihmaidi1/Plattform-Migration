import { describe, expect, it } from "vitest";
import { generateProject } from "../../src/generation/index.js";
import type { Condition, Input, RouteModel, Step, Value } from "../../src/models/index.js";

const id: Input = { kind: "input", from: "path", name: "id" };
const q: Input = { kind: "input", from: "query", name: "q" };

function route(path: string, steps: Step[], line = 1): RouteModel {
  const source = { file: "app.ts", line };
  return { method: "GET", path, steps, source, comments: [], lostComments: [] };
}

function respond(body: Value): Step {
  return { kind: "respond", status: 200, body };
}

const one = respond({ kind: "literal", value: 1 });

function writeFiles(...routes: RouteModel[]) {
  const { files } = generateProject("shop", routes);
  return new Map(files.map(({ path, content }) => [path, content]));
}

describe("values of the request in C#", () => {
  it("writes an action like one written by hand", () => {
    const isTop: Condition = { kind: "equals", input: id, to: "top" };
    const steps: Step[] = [
      { kind: "decide", condition: isTop, then: [one], otherwise: [] },
      respond({ kind: "record", fields: { id, q, ok: { kind: "literal", value: true } } }),
    ];
    expect(writeFiles(route("/a/{id}", steps)).get("Controllers/AController.cs"))
      .toBe(`using Microsoft.AspNetCore.Mvc;
using Shop.Support;

namespace Shop.Controllers;

[ApiController]
public class AController : ControllerBase
{
    // Source: app.ts:1
    [HttpGet("/a/{id}")]
    public IActionResult GetById(string id)
    {
        var q = Request.ReadQuery("q");

        if (id is "top")
        {
            return Ok(1);
        }

        return Ok(new Dictionary<string, object?>
        {
            ["id"] = id,
            ["ok"] = true,
        }.AddIfPresent("q", q));
    }
}
`);
  });

  it("adds only the support files that the routes need", () => {
    const support = (...routes: RouteModel[]) =>
      [...writeFiles(...routes).keys()].filter((path) => path.startsWith("Support/"));
    expect(support(route("/a", [one]))).toEqual([]);
    expect(support(route("/a/{id}", [one]))).toEqual(["Support/KeepBlankText.cs"]);
    expect(support(route("/a", [respond({ kind: "list", items: [q] })]))).toEqual([
      "Support/QueryValues.cs",
    ]);
  });

  it("keeps braces and quotes of a text", () => {
    const text: Value = { kind: "text", parts: [`{"a"} `, id, " ", q] };
    expect(
      writeFiles(route("/a/{id}", [respond(text)])).get("Controllers/AController.cs"),
    ).toContain(`return Ok($"{{\\"a\\"}} {id} {q.ToText()}");`);
  });

  it.each<[string, string, string]>([
    ["/a/{class}", "/a/{class}", "string @class"],
    ["/a/{action}", "/a/{action2}", "string action2"],
    ["/a/{student_id}", "/a/{studentId}", "string studentId"],
    ["/a/{ID}/{_id}", "/a/{id}/{id2}", "string id, string id2"],
    ["/a/{_}", "/a/{value}", "string value"],
  ])("names the parameters of %s", (path, written, parameters) => {
    const code = writeFiles(route(path, [one])).get("Controllers/AController.cs");
    expect(code).toContain(`[HttpGet("${written}")]`);
    expect(code).toContain(`(${parameters})`);
  });
});

describe("conditions in C#", () => {
  const equals: Condition = { kind: "equals", input: q, to: "a" };
  const missing: Condition = { kind: "missing", input: q };
  const filled: Condition = { kind: "filled", input: q };
  const any: Condition = { kind: "any", conditions: [equals, missing] };

  it.each<[Condition, string, string]>([
    [equals, `q is "a"`, `q is not "a"`],
    [{ kind: "equals", input: q, to: id }, `Equals(q, id)`, `!Equals(q, id)`],
    [missing, `q is null`, `q is not null`],
    [filled, `q is not (null or "")`, `q is null or ""`],
    [{ kind: "typed", input: q, as: "text" }, `q is string`, `q is not string`],
    [
      { kind: "all", conditions: [filled, any] },
      `q is not (null or "") && (q is "a" || q is null)`,
      `q is null or "" || (q is not "a" && q is not null)`,
    ],
  ])("writes %j and its opposite", (condition, code, opposite) => {
    const write = (tested: Condition) =>
      writeFiles(
        route("/a/{id}", [{ kind: "decide", condition: tested, then: [one], otherwise: [one] }]),
      ).get("Controllers/AController.cs");
    expect(write(condition)).toContain(`        if (${code})\n`);
    expect(write({ kind: "not", condition })).toContain(`        if (${opposite})\n`);
    expect(write({ kind: "not", condition: { kind: "not", condition } })).toContain(`if (${code})`);
  });
});

describe("the order of the routes", () => {
  const readPaths = (...paths: string[]) => {
    const { routes, diagnostics } = generateProject(
      "shop",
      paths.map((path, index) => route(path, [one], index + 1)),
    );
    return { paths: routes.map(({ path }) => path), diagnostics };
  };

  it("reports a route that ASP.NET Core would choose before an earlier one", () => {
    const { paths, diagnostics } = readPaths("/{a}/top", "/m/{id}");
    expect(paths).toEqual(["/{a}/top"]);
    expect(diagnostics).toMatchObject([{ code: "unsupported-by-target", source: { line: 2 } }]);
    expect(diagnostics[0]?.message).toContain("GET /{a}/top at line 1");
  });

  it.each([
    ["the more specific route comes first", ["/m/{id}", "/{a}/top"]],
    ["no request matches both", ["/{a}/top", "/m/{id}/x", "/m/low"]],
  ])("keeps the routes when %s", (_name, paths) => {
    expect(readPaths(...paths)).toEqual({ paths, diagnostics: [] });
  });

  it("reports a route that would answer for one that cannot be converted", () => {
    const broken = route("/a/top", [respond({ kind: "literal", value: "\ud800" })]);
    const { routes, diagnostics } = generateProject("shop", [broken, route("/a/{id}", [one], 2)]);
    expect(routes).toEqual([]);
    expect(diagnostics.map(({ source }) => source.line)).toEqual([1, 2]);
  });

  it("finds broken text in a condition and in the name of a query value", () => {
    const decide = (condition: Condition) =>
      generateProject("shop", [
        route("/a", [{ kind: "decide", condition, then: [one], otherwise: [one] }]),
      ]).diagnostics;
    expect(decide({ kind: "equals", input: q, to: "\ud800" })).toHaveLength(1);
    expect(decide({ kind: "filled", input: { ...q, name: "\ud800" } })).toHaveLength(1);
  });
});
