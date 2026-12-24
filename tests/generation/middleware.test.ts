import { describe, expect, it } from "vitest";
import { generateProject } from "../../src/generation/index.js";
import {
  buildAskSteps,
  type CounterModel,
  type FunctionCall,
  type Input,
  type MiddlewareModel,
  type RouteModel,
  type Step,
} from "../../src/models/index.js";

const id: Input = { kind: "input", from: "path", name: "id" };
const key: Input = { kind: "input", from: "query", name: "key" };
const pass: Step = { kind: "pass" };

function ask(name: string, steps: Step[], file = "src/auth.ts"): FunctionCall {
  return {
    kind: "call",
    function: {
      name,
      parameters: [],
      steps,
      result: [],
      getsRequest: true,
      givesAnswers: true,
      source: { file, line: name.length },
      comments: [],
      lostComments: [],
    },
    arguments: [],
  };
}

function answer(status: number, value: string | null): Step {
  return { kind: "respond", status, body: { kind: "literal", value } };
}

const checkKey = ask("checkKey", [
  {
    kind: "decide",
    condition: { kind: "filled", input: key },
    then: [pass],
    otherwise: [answer(401, "No key")],
  },
]);

function route(path: string, calls: FunctionCall[] = []): RouteModel {
  const source = { file: "app.ts", line: 9 };
  const steps = [...buildAskSteps(calls), answer(200, "ok")];
  return { method: "GET", path, steps, source, comments: [], lostComments: [] };
}

function use(call: FunctionCall, values: Partial<MiddlewareModel> = {}): MiddlewareModel {
  const source = { file: "app.ts", line: 4 };
  const { path = "/", runs = "before-routes", comments = [] } = values;
  return { path, runs, calls: [call], source, comments, lostComments: [] };
}

function generate(routes: RouteModel[], middleware: MiddlewareModel[] = [], hasBody = false) {
  const body = hasBody ? ({ withoutJson: "missing" } as const) : undefined;
  const { files, ...rest } = generateProject("shop", routes, body, middleware);
  return { ...rest, files: new Map(files.map(({ path, content }) => [path, content])) };
}

/** The lines of `Program.cs` that say what happens to a request, in their order. */
function readPipeline(program = ""): string[] {
  return program
    .split("\n")
    .filter((line) => /^(?:app|unanswered)\.(?:Use|Map|Run\(c)/.test(line))
    .map((line) => line.replace(/;$/, ""));
}

describe("functions that answer requests in C#", () => {
  it("writes a function like one written by hand", () => {
    const isZero = { kind: "equals", input: id, to: "0" } as const;
    const checkId = ask("checkId", [
      { kind: "decide", condition: isZero, then: [answer(400, null)], otherwise: [] },
      { kind: "decide", condition: { kind: "missing", input: key }, then: [], otherwise: [pass] },
      { kind: "respond", status: 204, body: { kind: "nothing" } },
    ]);
    const { files } = generate([route("/a/{id}", [checkId])]);
    expect(files.get("Functions/AuthFunctions.cs")).toBe(`using Microsoft.AspNetCore.Mvc;
using Shop.Support;

namespace Shop.Functions;

public static class AuthFunctions
{
    // Source: src/auth.ts:7
    public static IActionResult? CheckId(HttpRequest request, string id)
    {
        var key = request.ReadQuery("key");

        if (id is "0")
        {
            return Answers.Json(400, null);
        }

        if (key is null)
        {
        }
        else
        {
            return null;
        }

        return new NoContentResult();
    }
}
`);
  });

  it("asks before the route does anything else", () => {
    const checks = [checkKey, ask("answer", [pass])];
    const { files } = generate([route("/a/{answer}", checks)]);
    expect(files.get("Controllers/AController.cs")).toContain(`
    public IActionResult GetByAnswer(string answer)
    {
        if (AuthFunctions.CheckKey(Request) is { } answer2)
        {
            return answer2;
        }

        if (AuthFunctions.Answer(Request) is { } answer3)
        {
            return answer3;
        }

        return Ok("ok");
    }
`);
    expect([...files.keys()]).not.toContain("Support/Middleware.cs");
    expect(files.get("Support/Answers.cs")).toContain("namespace Shop.Support;");
  });

  it("gives functions without a name one each", () => {
    const { files } = generate([
      route("/a", [ask("middleware#1", [pass], "app.ts"), ask("middleware#2", [pass], "app.ts")]),
    ]);
    const code = files.get("Functions/AppFunctions.cs");
    expect(code).toContain("IActionResult? Middleware(HttpRequest request)");
    expect(code).toContain("IActionResult? Middleware2(HttpRequest request)");
  });

  it("does not hide the class that builds answers", () => {
    const { files } = generate([route("/a", [ask("answers", [answer(404, "none")])])]);
    expect(files.get("Functions/AuthFunctions.cs")).toContain("IActionResult Answers2(");
  });

  it("keeps the name of the request free", () => {
    const request: Input = { kind: "input", from: "query", name: "request" };
    const steps: Step[] = [
      { kind: "respond", status: 200, body: { kind: "text", parts: [request] } },
    ];
    const { files } = generate([route("/a", [ask("echo", steps)])]);
    expect(files.get("Functions/AuthFunctions.cs")).toContain(
      `var request2 = request.ReadQuery("request");`,
    );
  });
});

describe("middleware in Program.cs", () => {
  it("runs above and below the reader of the body, with its path and comments", () => {
    const { files } = generate(
      [route("/a")],
      [
        use(checkKey, { runs: "before-body", comments: ["First of all."] }),
        use(checkKey, { path: "/admin" }),
      ],
      true,
    );
    const program = files.get("Program.cs");
    expect(readPipeline(program)).toEqual([
      "app.UseFunction(AuthFunctions.CheckKey)",
      "app.UseJsonBody()",
      `app.UseFunction(AuthFunctions.CheckKey, "/admin")`,
      "app.MapControllers()",
      `app.MapFallback("{*path}", () => Results.NotFound())`,
    ]);
    expect(program).toContain(`// Source: app.ts:4
// First of all.
app.UseFunction(`);
    expect(program).toContain("using Shop.Functions;\nusing Shop.Support;\n");
    expect(files.has("Support/Middleware.cs")).toBe(true);
  });

  it("answers requests without a route when it stands below one", () => {
    const none = ask("notFound", [answer(404, "none")]);
    const { files } = generate([route("/a")], [use(none, { runs: "without-route" })]);
    expect(readPipeline(files.get("Program.cs"))).toEqual([
      "app.MapControllers()",
      "unanswered.UseFunction(AuthFunctions.NotFound)",
      "unanswered.Run(context => Results.NotFound().ExecuteAsync(context))",
      `app.MapFallback("{*path}", unanswered.Build())`,
    ]);
  });

  it("waits for its turn before it changes data", () => {
    const counter: CounterModel = {
      name: "visits",
      start: 0,
      source: { file: "app.ts", line: 2 },
      comments: [],
      lostComments: [],
    };
    const count = ask("countVisit", [
      { kind: "run", value: { kind: "next", counter, gives: "before" } },
      pass,
    ]);
    const above = generate(
      [route("/a")],
      [use(checkKey, { runs: "before-body" }), use(count, { runs: "before-body" })],
      true,
    );
    expect(readPipeline(above.files.get("Program.cs")).slice(0, 4)).toEqual([
      "app.UseFunction(AuthFunctions.CheckKey)",
      "app.UseOneAtATime()",
      "app.UseFunction(AuthFunctions.CountVisit)",
      "app.UseJsonBody()",
    ]);
    const below = generate([route("/a")], [use(checkKey), use(count)], true);
    expect(readPipeline(below.files.get("Program.cs")).slice(0, 4)).toEqual([
      "app.UseJsonBody()",
      "app.UseOneAtATime()",
      "app.UseFunction(AuthFunctions.CheckKey)",
      "app.UseFunction(AuthFunctions.CountVisit)",
    ]);
  });

  it("reports the middleware behind one that .NET cannot repeat", () => {
    const broken = use(ask("broken", [answer(400, "\ud83d")]), { path: "/a" });
    const result = generate(
      [route("/c")],
      [broken, use(checkKey, { path: "/a/b" }), use(checkKey)],
    );
    expect(result.middleware.map(({ path }) => path)).toEqual(["/"]);
    expect(result.diagnostics).toHaveLength(2);
  });

  it("reports text that .NET cannot send, and the routes behind it", () => {
    const broken = use(ask("broken", [answer(400, "\ud83d")]), { path: "/a" });
    const result = generate([route("/a/b"), route("/c")], [broken]);
    expect(result.middleware).toEqual([]);
    expect(result.routes.map(({ path }) => path)).toEqual(["/c"]);
    expect(result.diagnostics).toMatchObject([
      { code: "unsupported-by-target", source: { line: 4 } },
      { code: "unsupported-by-target", source: { line: 9 } },
    ]);
    expect([...result.files.keys()].some((path) => path.startsWith("Functions/"))).toBe(false);
  });
});
