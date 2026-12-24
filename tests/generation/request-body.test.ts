import { describe, expect, it } from "vitest";
import { generateProject } from "../../src/generation/index.js";
import type { Condition, Field, Input, RouteModel, Step } from "../../src/models/index.js";

const body: Input = { kind: "input", from: "body", name: "body" };
const name: Field = { kind: "field", of: body, name: "name", withoutValue: "fails" };
const kept = { kind: "named", name: "name", can: ["json"] } as const;
const answer: Step = { kind: "respond", status: 200, body: { kind: "literal", value: 1 } };

function writeFiles(
  steps: Step[],
  withoutJson: "empty-object" | "missing" = "missing",
): Map<string, string> {
  const source = { file: "app.ts", line: 1 };
  const route: RouteModel = {
    method: "POST",
    path: "/a",
    steps,
    source,
    comments: [],
    lostComments: [],
  };
  const { files } = generateProject("shop", [route], { withoutJson });
  return new Map(files.map(({ path, content }) => [path, content]));
}

describe("request bodies in C#", () => {
  it("writes an action like one written by hand", () => {
    const steps: Step[] = [
      { kind: "keep", name: "name", value: name },
      {
        kind: "decide",
        condition: { kind: "not", condition: { kind: "filled", input: kept } },
        then: [answer],
        otherwise: [],
      },
      {
        kind: "respond",
        status: 201,
        body: {
          kind: "record",
          fields: { name: kept, all: body, text: { kind: "text", parts: ["<", kept, ">"] } },
        },
      },
    ];
    expect(writeFiles(steps).get("Controllers/AController.cs")).toContain(`
        var body = Request.ReadBody();
        var name = body.GetField("name");

        if (!name.IsFilled())
        {
            return Ok(1);
        }

        return StatusCode(201, new Dictionary<string, object?>
        {
            ["text"] = $"<{name.ToJsonText()}>",
        }
            .AddIfPresent("name", name)
            .AddIfPresent("all", body));
`);
  });

  it.each<[Condition, string, string]>([
    [{ kind: "filled", input: body }, `body.IsFilled()`, `!body.IsFilled()`],
    [{ kind: "null", input: body }, `body.IsJsonNull()`, `!body.IsJsonNull()`],
    [{ kind: "missing", input: body }, `body is null`, `body is not null`],
    [{ kind: "equals", input: body, to: 5 }, `body is 5d`, `body is not 5d`],
    [{ kind: "equals", input: body, to: false }, `body is false`, `body is not false`],
    [{ kind: "typed", input: body, as: "number" }, `body is double`, `body is not double`],
    [{ kind: "typed", input: body, as: "boolean" }, `body is bool`, `body is not bool`],
  ])("writes %j and its opposite", (condition, code, opposite) => {
    const write = (tested: Condition) =>
      writeFiles([
        { kind: "decide", condition: tested, then: [answer], otherwise: [] },
        answer,
      ]).get("Controllers/AController.cs");
    expect(write(condition)).toContain(`if (${code})\n`);
    expect(write({ kind: "not", condition })).toContain(`if (${opposite})\n`);
  });

  it("asks a text for a number, which JavaScript allows and which is never true", () => {
    const text = { kind: "named", name: "name", can: ["text"] } as const;
    const steps: Step[] = [
      { kind: "keep", name: "name", value: { kind: "text", parts: ["a", body] } },
      {
        kind: "decide",
        condition: {
          kind: "any",
          conditions: [
            { kind: "equals", input: text, to: 5 },
            { kind: "typed", input: text, as: "number" },
          ],
        },
        then: [answer],
        otherwise: [],
      },
      answer,
    ];
    expect(writeFiles(steps).get("Controllers/AController.cs")).toContain(
      `if ((object?)name is 5d || (object?)name is double)`,
    );
  });

  it("uses a field that may have nothing to look in", () => {
    const steps: Step[] = [
      {
        kind: "respond",
        status: 200,
        body: { kind: "list", items: [{ ...name, withoutValue: "missing" }] },
      },
    ];
    expect(writeFiles(steps).get("Controllers/AController.cs")).toContain(
      `return Ok(new object?[] { body.FindField("name") });`,
    );
  });

  it("reads bodies before every route, also when no route uses them", () => {
    const files = writeFiles([answer]);
    expect(files.get("Program.cs")).toMatch(/app\.UseJsonBody\(\);\n\napp\.MapControllers/);
    expect([...files.keys()].filter((path) => path.startsWith("Support/"))).toEqual([
      "Support/JsonNumbers.cs",
      "Support/JsonValues.cs",
      "Support/OptionalValues.cs",
      "Support/RequestBody.cs",
    ]);
  });

  it("gives an empty object without JSON for Express 4", () => {
    const read = (withoutJson: "empty-object" | "missing") =>
      writeFiles([answer], withoutJson).get("Support/RequestBody.cs");
    expect(read("missing")).toContain("            return null;\n");
    expect(read("empty-object")).toContain(
      "return new Dictionary<string, object?>();\n        }\n\n        var encoding",
    );
  });
});
