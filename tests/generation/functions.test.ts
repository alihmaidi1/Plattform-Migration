import { describe, expect, it } from "vitest";
import { generateProject } from "../../src/generation/index.js";
import type {
  FunctionModel,
  NamedValue,
  RouteModel,
  Step,
  Value,
  ValueKind,
} from "../../src/models/index.js";

const text: NamedValue = { kind: "named", name: "x", can: ["text"] };
const any: NamedValue = { kind: "named", name: "x", can: ["text", "texts", "missing"] };

function give(value: Value): Step {
  return { kind: "return", value };
}

function createFunction(name: string, changes: Partial<FunctionModel> = {}): FunctionModel {
  return {
    name,
    parameters: [text],
    steps: [give(text)],
    result: ["text"],
    source: { file: "src/rules.ts", line: 1 },
    comments: [],
    lostComments: [],
    ...changes,
  };
}

function call(called: FunctionModel, argument: Value = { kind: "literal", value: "a" }) {
  return { kind: "call" as const, function: called, arguments: [argument] };
}

function route(steps: Step[]): RouteModel {
  const source = { file: "app.ts", line: 1 };
  return { method: "GET", path: "/a", steps, source, comments: [], lostComments: [] };
}

function respond(...items: Value[]): Step {
  return { kind: "respond", status: 200, body: { kind: "list", items } };
}

/** The files for a route that calls the functions, by path. */
function writeFiles(functions: readonly FunctionModel[], project = "shop") {
  const { files } = generateProject(project, [route([respond(...functions.map((f) => call(f)))])]);
  return new Map(files.map(({ path, content }) => [path, content]));
}

describe("the class for a source file", () => {
  it("looks like one written by hand", () => {
    const greet = createFunction("greet", {
      steps: [give({ kind: "text", parts: ["Hello, ", text] })],
      source: { file: "src/rules.ts", line: 9 },
    });
    const check = createFunction("check", {
      parameters: [any],
      steps: [
        { kind: "keep", name: "y", value: call(greet) },
        { kind: "keep", name: "y#2", value: call(greet, { kind: "literal", value: "b" }) },
        {
          kind: "decide",
          condition: { kind: "missing", input: any },
          then: [give({ kind: "named", name: "y#2", can: ["text"] })],
          otherwise: [],
        },
        give({ kind: "nothing" }),
      ],
      result: ["text", "missing"],
      source: { file: "src/rules.ts", line: 3 },
      comments: ["Checks a value."],
    });
    expect(writeFiles([check]).get("Functions/RulesFunctions.cs")).toBe(`namespace Shop.Functions;

public static class RulesFunctions
{
    // Source: src/rules.ts:3
    // Checks a value.
    public static string? Check(object? x)
    {
        var y = Greet("a");
        var y2 = Greet("b");

        if (x is null)
        {
            return y2;
        }

        return null;
    }

    // Source: src/rules.ts:9
    public static string Greet(string x)
    {
        return $"Hello, {x}";
    }
}
`);
  });

  it("is called from the controller, and named with the place of the handler", () => {
    const files = generateProject("shop", [
      {
        ...route([respond(call(createFunction("isKnown")))]),
        handler: { file: "src/get.ts", line: 4 },
      },
    ]).files;
    const controller = files.find(({ path }) => path.startsWith("Controllers/"))?.content;
    expect(controller).toContain("using Shop.Functions;\n\nnamespace");
    expect(controller).toContain("    // Source: app.ts:1, src/get.ts:4\n");
    expect(controller).toContain(`Ok(new object?[] { RulesFunctions.IsKnown("a") })`);
  });

  it.each<[string, string]>([
    ["src/student.rules.ts", "StudentRulesFunctions"],
    ["src/students/index.ts", "StudentsFunctions"],
    ["index.ts", "IndexFunctions"],
    ["2fa.ts", "File2faFunctions"],
    ["mathFunctions.ts", "MathFunctions"],
    ["functions.ts", "FunctionsFunctions"],
    ["shopFunctions.ts", "ShopFunctions2"],
  ])("of %s is %s", (file, name) => {
    const files = writeFiles([createFunction("f", { source: { file, line: 1 } })], "shopFunctions");
    expect([...files.keys()]).toContain(`Functions/${name}.cs`);
  });

  it("keeps files and functions with the same C# name apart", () => {
    const files = writeFiles([
      createFunction("isKnown"),
      createFunction("is_known"),
      createFunction("equals"),
      createFunction("isKnown", { source: { file: "lib/rules.ts", line: 1 } }),
    ]);
    expect(files.get("Functions/RulesFunctions2.cs")).toMatch(
      / IsKnown\([^]* IsKnown2\([^]* Equals2\(/,
    );
    expect(files.get("Controllers/AController.cs")).toContain("RulesFunctions2.Equals2(");
  });

  it("does not hide a class behind a method", () => {
    const files = writeFiles([createFunction("mathFunctions"), createFunction("main")]);
    const code = files.get("Functions/RulesFunctions.cs");
    expect(code).toContain(" MathFunctions2(");
    expect(code).toContain(" Main2(");
    const { files: others } = generateProject("shop", [
      { ...route([respond(call(createFunction("f")))]), path: "/a/functions" },
    ]);
    expect(others[0]?.content).toContain(" GetFunctions2(");
  });

  it.each<[ValueKind[], string]>([
    [["text"], "string"],
    [["text", "null"], "string?"],
    [["boolean"], "bool"],
    [["boolean", "text"], "object"],
    [["object", "missing"], "object?"],
    [["null"], "object?"],
    [["text", "texts"], "object"],
  ])("writes the result %j as %s", (result, type) => {
    const files = writeFiles([createFunction("f", { result })]);
    expect(files.get("Functions/RulesFunctions.cs")).toContain(`public static ${type} F(`);
  });
});

describe("what a function gives back", () => {
  const optional = createFunction("f", { steps: [give({ kind: "nothing" })], result: ["missing"] });

  it("is left out of an object when it is missing", () => {
    const body: Value = { kind: "record", fields: { a: call(optional) } };
    const { files } = generateProject("shop", [route([{ kind: "respond", status: 200, body }])]);
    const contents = new Map(files.map(({ path, content }) => [path, content]));
    expect(contents.get("Controllers/AController.cs")).toContain(
      `.AddIfPresent("a", RulesFunctions.F("a"))`,
    );
    expect([...contents.keys()]).toContain("Support/OptionalValues.cs");
  });

  it("decides in a condition", () => {
    const known = createFunction("isKnown", { result: ["boolean"] });
    const input = call(known);
    const steps: Step[] = [
      {
        kind: "decide",
        condition: { kind: "not", condition: { kind: "true", input } },
        then: [respond({ kind: "truth", condition: { kind: "true", input } })],
        otherwise: [respond()],
      },
    ];
    const code = generateProject("shop", [route(steps)]).files[0]?.content;
    expect(code).toContain(`if (!RulesFunctions.IsKnown("a"))`);
    expect(code).toContain(`Ok(new object?[] { RulesFunctions.IsKnown("a") })`);
  });

  it("counts for the limits of ASP.NET Core", () => {
    let deep: Value = { kind: "literal", value: 1 };
    for (let level = 0; level < 16; level += 1) deep = { kind: "list", items: [deep] };
    const inner = createFunction("inner", { steps: [give(deep)], result: ["object"] });
    const broken = createFunction("broken", {
      steps: [give({ kind: "literal", value: "\ud800" })],
    });
    const diagnose = (...steps: Step[]) => generateProject("shop", [route(steps)]).diagnostics;
    expect(diagnose(respond(call(inner)))).toEqual([]);
    const stored: Step = { kind: "keep", name: "y", value: call(inner) };
    expect(diagnose(stored, respond(deep, call(inner)))).toHaveLength(1);
    expect(diagnose(respond(call(broken)))).toHaveLength(1);
  });

  it("is written quickly for long chains of functions", () => {
    let last = createFunction("f0");
    for (let index = 1; index < 40; index += 1) {
      const inner = call(last);
      const steps = [give({ kind: "list", items: [] }), give(inner), give(inner)];
      last = createFunction(`f${String(index)}`, { steps });
    }
    expect(writeFiles([last]).get("Functions/RulesFunctions.cs")).toContain(" F39(");
  });
});
