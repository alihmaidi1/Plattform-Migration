import { describe, expect, it } from "vitest";
import { generateProject } from "../../src/generation/index.js";
import type {
  Condition,
  Input,
  Operand,
  RecordField,
  RecordModel,
  RouteModel,
  Step,
} from "../../src/models/index.js";

const source = { file: "app.ts", line: 4 };
const age: RecordField = { name: "age", can: ["number", "missing"] };
const title: RecordField = { name: "title", can: ["text", "missing"] };
const done: RecordField = { name: "is-done", can: ["boolean", "missing"] };

const answer: Step = { kind: "respond", status: 200, body: { kind: "literal", value: 1 } };

function createRecord(name: string, fields: RecordField[] = [title, age, done]): RecordModel {
  return { name, fields, source };
}

function read(record: RecordModel, { name, can }: RecordField): Operand {
  return { kind: "property", of: bodyOf(record), name, can, withoutValue: "fails" };
}

function bodyOf(record: RecordModel): Input {
  return { kind: "input", from: "body", name: "body", record };
}

function send(value: Operand): Step {
  return { kind: "respond", status: 200, body: value };
}

function route(method: RouteModel["method"], path: string, steps: Step[]): RouteModel {
  return { method, path, steps, source, comments: [], lostComments: [] };
}

function writeFiles(routes: RouteModel[]): Map<string, string> {
  const { files } = generateProject("shop", routes, { withoutJson: "missing" });
  return new Map(files.map(({ path, content }) => [path, content]));
}

/** The names of the classes for one body of each route. */
function nameClasses(routes: [RouteModel["method"], string][]): string[] {
  const files = writeFiles(
    routes.map(([method, path], index) =>
      route(method, path, [send(read(createRecord(String(index)), title))]),
    ),
  );
  return [...files.keys()].flatMap((path) => /^DTOs\/(.*)\.cs$/.exec(path)?.[1] ?? []).sort();
}

describe("classes for request bodies", () => {
  it("get a property that may be missing for each field", () => {
    const record = createRecord("POST /tasks");
    const files = writeFiles([route("POST", "/tasks", [send(read(record, title))])]);
    expect(files.get("DTOs/CreateTaskDto.cs")).toBe(`using System.Text.Json.Serialization;

namespace Shop.DTOs;

// Source: app.ts:4
public class CreateTaskDto
{
    [JsonPropertyName("title")]
    public string? Title { get; set; }

    [JsonPropertyName("age")]
    public double? Age { get; set; }

    [JsonPropertyName("is-done")]
    public bool? IsDone { get; set; }
}
`);
    expect(files.get("Controllers/TasksController.cs")).toMatch(
      /using Shop\.DTOs;[^]*public IActionResult Post\(CreateTaskDto body\)/,
    );
  });

  it("leave the reading of the body to ASP.NET Core, which refuses the text 5 for a number", () => {
    const record = createRecord("POST /tasks");
    const files = writeFiles([route("POST", "/tasks", [send(read(record, title))])]);
    expect(files.get("Program.cs")).toContain("NumberHandling = JsonNumberHandling.Strict;");
    expect(files.get("Program.cs")).not.toContain("UseJsonBody");
    expect([...files.keys()]).not.toContain("Support/RequestBody.cs");
    expect([...files.keys()]).not.toContain("Support/JsonValues.cs");
  });

  it("stand next to bodies that the project reads itself", () => {
    const anyBody: Input = { kind: "input", from: "body", name: "body" };
    const files = writeFiles([
      route("POST", "/tasks", [send(read(createRecord("POST /tasks"), title))]),
      route("POST", "/echo", [send(anyBody)]),
    ]);
    expect(files.get("Program.cs")).toContain("app.UseJsonBody();");
    expect(files.get("Support/RequestBody.cs")).toContain("request.Body = ");
    expect(files.has("DTOs/CreateTaskDto.cs")).toBe(true);
  });

  it("are not written for a project without them", () => {
    const files = writeFiles([route("GET", "/a", [answer])]);
    expect(files.get("Program.cs")).not.toMatch(/NumberHandling|DTOs/);
  });

  it("read fields with their case when two of them differ only in that", () => {
    const fields = [title, { ...title, name: "Title" }];
    const record = createRecord("POST /tasks", fields);
    const files = writeFiles([route("POST", "/tasks", [send(read(record, title))])]);
    expect(files.get("Program.cs")).toContain("PropertyNameCaseInsensitive = false;");
    expect(files.get("DTOs/CreateTaskDto.cs")?.match(/public string\? \w+/g)).toHaveLength(2);
  });

  it("take their names from the route", () => {
    expect(
      nameClasses([
        ["POST", "/students"],
        ["PUT", "/students/{id}"],
        ["PATCH", "/students/{id}"],
        ["POST", "/auth/login"],
        ["POST", "/"],
        ["POST", "/status"],
        ["POST", "/students/{id}/courses"],
      ]),
    ).toEqual([
      "CreateCourseDto",
      "CreateStudentDto",
      "HomeDto",
      "LoginDto",
      "PatchStudentDto",
      "StatusDto",
      "UpdateStudentDto",
    ]);
  });

  it("get different names for equal words", () => {
    const names = nameClasses([
      ["POST", "/students"],
      ["POST", "/schools/{id}/students"],
    ]);
    expect(new Set(names).size).toBe(2);
  });

  it("are shared by routes that share the record", () => {
    const steps = [send(read(createRecord("POST /students"), title))];
    const files = writeFiles([route("POST", "/students", steps), route("PUT", "/students", steps)]);
    expect([...files.keys()].filter((path) => path.startsWith("DTOs/"))).toEqual([
      "DTOs/StudentDto.cs",
    ]);
  });
});

describe("fields of a body class", () => {
  const record = createRecord("POST /tasks");
  const write = (condition: Condition) =>
    writeFiles([
      route("POST", "/tasks", [
        { kind: "decide", condition, then: [answer], otherwise: [] },
        answer,
      ]),
    ]).get("Controllers/TasksController.cs");

  it.each<[Condition, string]>([
    [{ kind: "typed", input: read(record, title), as: "text" }, "body.Title is not null"],
    [{ kind: "typed", input: read(record, age), as: "number" }, "body.Age is not null"],
    [{ kind: "missing", input: read(record, done) }, "body.IsDone is null"],
    [{ kind: "filled", input: read(record, done) }, "body.IsDone is true"],
    [{ kind: "equals", input: read(record, title), to: "x" }, 'body.Title is "x"'],
  ])("are checked for %j", (condition, code) => {
    expect(write(condition)).toContain(`if (${code})`);
  });

  it("are read without a question mark after a check", () => {
    const checked: Operand = {
      kind: "property",
      of: bodyOf(record),
      name: "age",
      can: ["number"],
      declared: age.can,
      withoutValue: "fails",
    };
    const files = writeFiles([route("POST", "/tasks", [send(checked)])]);
    expect(files.get("Controllers/TasksController.cs")).toContain("body.Age.Value");
  });
});
