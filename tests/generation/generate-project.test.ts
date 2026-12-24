import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generateProject } from "../../src/generation/index.js";
import type { HttpMethod, JsonValue, RouteModel } from "../../src/models/index.js";

function route(path: string, body: JsonValue = 1, status = 200): RouteModel {
  return {
    method: "GET",
    path,
    steps: [{ kind: "respond", status, body: { kind: "literal", value: body } }],
    source: { file: "src/app.ts", line: 6 },
    comments: [],
    lostComments: [],
  };
}

/** The generated controllers as one text. */
function writeControllers(...routes: RouteModel[]): string {
  const { files } = generateProject("shop", routes);
  return files
    .filter(({ path }) => path.startsWith("Controllers/"))
    .map(({ content }) => content)
    .join("\n");
}

/** The C# expression between `Ok(` and `);`. */
function writeBody(body: JsonValue): string | undefined {
  return /return Ok\((.*)\);/s.exec(writeControllers(route("/a", body)))?.[1];
}

describe("files", () => {
  it("writes a project file, Program.cs and a controller for each first segment", () => {
    const { files } = generateProject("hello-api", [route("/b"), route("/a/x"), route("/a/y")]);
    expect(files.map(({ path }) => path)).toEqual([
      "Controllers/AController.cs",
      "Controllers/BController.cs",
      "HelloApi.csproj",
      "Program.cs",
    ]);
  });

  it("writes a controller like one written by hand", () => {
    const routes = [
      route("/students", { name: "Sara", next: null }),
      route("/students/top", [], 503),
    ];
    expect(generateProject("shop", routes).files[0]?.content).toBe(`using Microsoft.AspNetCore.Mvc;

namespace Shop.Controllers;

[ApiController]
public class StudentsController : ControllerBase
{
    // Source: src/app.ts:6
    [HttpGet("/students")]
    public IActionResult Get()
    {
        return Ok(new
        {
            name = "Sara",
            next = (object?)null,
        });
    }

    // Source: src/app.ts:6
    [HttpGet("/students/top")]
    public IActionResult GetTop()
    {
        return StatusCode(503, new object?[] { });
    }
}
`);
  });

  it("keeps a line break in a file name inside the comment", () => {
    const source = { file: "a\nb\u2028c.ts", line: 1 };
    expect(writeControllers({ ...route("/a"), source })).toContain(
      "// Source: a\\u000ab\\u2028c.ts:1\n",
    );
  });
});

describe("comments", () => {
  it("writes them between the source and the route", () => {
    const comments = ["Used by the app.", "", "  */ {{path}} $& \u2028 end"];
    expect(writeControllers({ ...route("/a"), comments })).toContain(`    // Source: src/app.ts:6
    // Used by the app.
    //
    //   */ {{path}} $& \\u2028 end
    [HttpGet("/a")]
`);
  });
});

describe("long arrays", () => {
  const lines = (body: JsonValue) => writeBody(body)?.split("\n");
  // Around the text: 8 spaces, `return Ok(new object?[] { "" });`.
  const longest = "a".repeat(100 - 8 - `return Ok(new object?[] { "" });`.length);

  it("stay on a line of 100 characters", () => {
    expect(lines([longest])).toHaveLength(1);
  });

  it("get a line for each item when the line is longer", () => {
    expect(lines([`${longest}a`, 1])).toEqual([
      "new object?[]",
      "        {",
      `            "${longest}a",`,
      "            1,",
      "        }",
    ]);
  });

  it("count the name in front of them", () => {
    const key = "k".repeat(20);
    expect(lines({ [key]: [longest] })).toHaveLength(7);
    expect(lines({ [key]: [longest.slice(24)] })).toHaveLength(4);
  });
});

describe("names", () => {
  it.each([
    ["hello-api", "HelloApi"],
    ["My.App 2", "MyApp2"],
    ["2fa", "App2fa"],
    ["web-application", "AppWebApplication"],
    ["program", "AppProgram"],
    ["request-body", "AppRequestBody"],
    ["json-numbers", "AppJsonNumbers"],
    ["results", "AppResults"],
    ["SYSTEM", "AppSYSTEM"],
    ["متجر", "App"],
  ])("names the project of %s", (source, name) => {
    const paths = generateProject(source, []).files.map(({ path }) => path);
    expect(paths).toContain(`${name}.csproj`);
  });

  it("gives no project the name of a type that a template uses", () => {
    const types = readdirSync("templates/aspnet")
      .filter((file) => file.endsWith(".cs"))
      .flatMap((file) => {
        const code = readFileSync(`templates/aspnet/${file}`, "utf8");
        const statements = code.replace(/^\s*(\/\/|using |namespace ).*$/gm, "");
        // Names in front of a member and behind `new`. A generic type cannot be a namespace.
        return [...statements.matchAll(/(?:\bnew |(?<![\w."\\]))([A-Z]\w+)(?=[.(])/g)];
      })
      .filter(
        ({ 0: text, index, input }) =>
          text.startsWith("new ") || input[index + text.length] === ".",
      )
      .map(([, type]) => type ?? "");
    expect(types).toContain("JsonValues");
    for (const type of types) {
      if (["Request", "Escapes"].includes(type)) continue;
      const paths = generateProject(type, []).files.map(({ path }) => path);
      expect(paths).toContain(`App${type}.csproj`);
    }
  });

  it.each([
    ["/", "HomeController", "Get"],
    ["/order-items", "OrderItemsController", "Get"],
    ["/api/v1/students/top-10", "StudentsController", "GetTop10"],
    ["/API/V2", "V2Controller", "Get"],
    ["/api", "ApiController", "Get"],
    ["/2fa", "Route2faController", "Get"],
    ["/-/x", "RouteController", "GetX"],
    ["/a/type", "AController", "GetType2"],
    ["/get/controller", "GetController", "GetController2"],
    ["/a/hash-code", "AController", "GetHashCode2"],
    ["/students/{id}", "StudentsController", "GetById"],
    ["/students/{id}/courses/{course_id}", "StudentsController", "GetByIdCoursesByCourseId"],
    ["/{page}", "HomeController", "GetByPage"],
    ["/api/v1/{id}", "V1Controller", "GetById"],
  ])("names the controller and action of %s", (path, controller, action) => {
    const code = writeControllers(route(path));
    expect(code).toContain(`public class ${controller} :`);
    expect(code).toContain(`public IActionResult ${action}(`);
  });

  it.each<[HttpMethod, string]>([
    ["GET", "Get"],
    ["POST", "Post"],
    ["PUT", "Put"],
    ["PATCH", "Patch"],
    ["DELETE", "Delete"],
  ])("writes the attribute and the action of %s", (method, word) => {
    const code = writeControllers(
      { ...route("/students"), method },
      { ...route("/students/top"), method },
    );
    expect(code).toContain(`[Http${word}("/students")]\n    public IActionResult ${word}()`);
    expect(code).toContain(`[Http${word}("/students/top")]\n    public IActionResult ${word}Top()`);
  });

  it("numbers no action when only the method differs", () => {
    const code = writeControllers(route("/a"), { ...route("/a"), method: "POST" });
    expect(code).toContain("IActionResult Get()");
    expect(code).toContain("IActionResult Post()");
  });

  it("numbers actions that have the same name", () => {
    const code = writeControllers(route("/a/2"), route("/a"), route("/api/a"), route("/v1/a"));
    expect([...code.matchAll(/IActionResult (\w+)/g)].map(([, name]) => name)).toEqual([
      "Get2",
      "Get",
      "Get3",
      "Get4",
    ]);
  });

  it("shares a controller between names that differ only in case", () => {
    const { files } = generateProject("shop", [route("/foo-bar"), route("/foobar/x")]);
    expect(files.filter(({ path }) => path.startsWith("Controllers/"))).toHaveLength(1);
    expect(files[0]?.path).toBe("Controllers/FooBarController.cs");
  });
});

describe("JSON values", () => {
  it.each<[JsonValue, string]>([
    [null, "null"],
    [true, "true"],
    [30, "30"],
    [-2147483648, "-2147483648"],
    [2147483648, "2147483648L"],
    [Number.MAX_SAFE_INTEGER, "9007199254740991L"],
    [0.1, "0.1d"],
    [1e21, "1e+21d"],
    [`"\\`, `"\\"\\\\"`],
    ["\n\u0085\u2028 مرحبا 😀", `"\\u000a\\u0085\\u2028 مرحبا 😀"`],
    ["$& {{action}}", `"$& {{action}}"`],
    [{}, "new { }"],
    [[], "new object?[] { }"],
    [[1, "a", null], `new object?[] { 1, "a", null }`],
    [[[1]], "new object?[]\n        {\n            new object?[] { 1 },\n        }"],
    [{ class: 1 }, "new\n        {\n            @class = 1,\n        }"],
  ])("writes %j", (value, code) => {
    expect(writeBody(value)).toBe(code);
  });

  it.each<[string, JsonValue]>([
    ["is not a plain name", { "retry-after": null }],
    ["differs from another only in case", { a: 1, A: null }],
  ])("writes a dictionary when a key %s", (_name, value) => {
    expect(writeBody(value)).toMatch(
      /^new Dictionary<string, object\?>\n.*\["[\w-]+"\] = null,\n/s,
    );
  });
});

describe("routes that ASP.NET Core cannot repeat", () => {
  const nest = (levels: number): JsonValue => (levels === 0 ? 1 : [nest(levels - 1)]);

  it.each<[string, RouteModel]>([
    ["a path that starts with /~", route("/~user")],
    ["half of a surrogate pair in a string", route("/a", ["\ud800"])],
    ["half of a surrogate pair in a key", route("/a", { "\udc00": 1 })],
    ["more than 31 levels", route("/a", nest(32))],
  ])("reports %s", (_name, unsupported) => {
    const result = generateProject("shop", [unsupported, route("/b")]);
    expect(result.routes.map(({ path }) => path)).toEqual(["/b"]);
    expect(result.diagnostics).toMatchObject([
      { code: "unsupported-by-target", source: { file: "src/app.ts", line: 6 } },
    ]);
    expect(result.files.map(({ path }) => path)).not.toContain("Controllers/AController.cs");
  });

  it("names the deepest level", () => {
    const { diagnostics } = generateProject("shop", [route("/a", nest(32))]);
    expect(diagnostics[0]?.message).toContain("more than 31 nested levels");
  });

  it("keeps 31 levels", () => {
    expect(generateProject("shop", [route("/a", nest(31))]).diagnostics).toEqual([]);
  });
});
