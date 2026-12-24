import { describe, expect, it } from "vitest";
import { generateProject } from "../../src/generation/index.js";
import type {
  Condition,
  FunctionModel,
  ListModel,
  NamedValue,
  Operand,
  RouteModel,
  Search,
  Step,
} from "../../src/models/index.js";

function createList(changes: Partial<ListModel> = {}): ListModel {
  return {
    name: "students",
    itemName: "Student",
    fields: [
      { name: "id", can: ["number"] },
      { name: "note", can: ["text", "null"] },
      { name: "class", can: ["boolean", "missing"] },
      { name: "code", can: ["text", "number"] },
    ],
    items: [
      { id: 1, note: "a", class: true, code: 5 },
      { id: 2.5, note: null, code: "x" },
    ],
    source: { file: "src/data/students.ts", line: 3 },
    comments: ["All students."],
    lostComments: [],
    ...changes,
  };
}

const list = createList();
const students: Operand = { kind: "stored", list };
const item: NamedValue = { kind: "named", name: "student", can: ["item"], record: list };
const count: Operand = { kind: "count", of: students };
const id: Operand = property(item, "id", ["number"]);

function property(of: Operand, name: string, can: NamedValue["can"]): Operand {
  return { kind: "property", of, name, can, withoutValue: "fails" };
}

function search(wanted: Search["wanted"], condition: Condition): Search {
  return { kind: "search", wanted, in: students, item, condition };
}

function route(steps: Step[]): RouteModel {
  const source = { file: "app.ts", line: 1 };
  return { method: "GET", path: "/a", steps, source, comments: [], lostComments: [] };
}

function send(body: Operand): Step {
  return { kind: "respond", status: 200, body };
}

function write(steps: Step[], project = "shop") {
  const { files } = generateProject(project, [route(steps)]);
  return new Map(files.map(({ path, content }) => [path, content]));
}

/** The C# code of a condition on one item. */
function writeCondition(condition: Condition): string | undefined {
  const code = write([send(search("all", condition))]).get("Controllers/AController.cs");
  return /FindAll\(student => (.*)\)\);/.exec(code ?? "")?.[1];
}

describe("a list", () => {
  const files = write([send(students)]);

  it("has a class for its items", () => {
    expect(files.get("Models/Student.cs")).toBe(`using System.Text.Json.Serialization;

namespace Shop.Models;

// Source: src/data/students.ts:3
public class Student
{
    [JsonPropertyName("id")]
    public required double Id { get; set; }

    [JsonPropertyName("note")]
    public string? Note { get; set; }

    [JsonPropertyName("class")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public bool? Class { get; set; }

    [JsonPropertyName("code")]
    public required object Code { get; set; }
}
`);
  });

  it("starts with the items of the source", () => {
    expect(files.get("Data/StudentsData.cs")).toBe(`using Student = Shop.Models.Student;

namespace Shop.Data;

public static class StudentsData
{
    // Source: src/data/students.ts:3
    // All students.
    public static readonly List<Student> Students = new()
    {
        new()
        {
            Id = 1,
            Note = "a",
            Class = true,
            Code = 5d,
        },
        new()
        {
            Id = 2.5d,
            Note = null,
            Code = "x",
        },
    };
}
`);
  });

  it("is read by its class, and its numbers are sent as Express sends them", () => {
    expect(files.get("Controllers/AController.cs")).toContain("return Ok(StudentsData.Students);");
    expect(files.get("Controllers/AController.cs")).toContain("using Shop.Data;\n");
    expect(files.get("Program.cs")).toContain("Converters.Add(new JsonNumbers());");
    expect([...files.keys()].filter((path) => path.startsWith("Support/"))).toEqual([
      "Support/JsonNumbers.cs",
    ]);
  });

  it.each([
    ["students", undefined, "Student"],
    ["categories", undefined, "Category"],
    ["classes", undefined, "Class"],
    ["data", undefined, "DataItem"],
    ["students", "Data", "Data2"],
    ["students", "Shop", "Shop2"],
    ["students", "StudentsData", "StudentsData2"],
    ["students", "ruleFunctions", "RuleFunctions2"],
    ["students", "JsonNumbers", "JsonNumbers2"],
    ["programs", undefined, "Program2"],
    ["students", "System", "System2"],
    ["قائمة", undefined, "Item"],
  ])("with the name %s and the type %s has items of the class %s", (name, itemName, expected) => {
    const files = write([send({ kind: "stored", list: createList({ name, itemName }) })]);
    expect([...files.keys()]).toContain(`Models/${expected}.cs`);
  });

  it("of route.ts does not hide the route data of a controller", () => {
    const routes = createList({ source: { file: "src/route.ts", line: 1 } });
    expect([...write([send({ kind: "stored", list: routes })]).keys()]).toContain(
      "Data/RouteData2.cs",
    );
  });

  it("gives every field a name of its own", () => {
    const names = ["name", "Name", "student", "to-string", "2nd", "عمر"];
    const fields = names.map((name) => ({ name, can: ["number"] as const }));
    const twins = createList({ fields, items: [] });
    const files = write([send({ kind: "stored", list: twins })]);
    const code = files.get("Models/Student.cs") ?? "";
    expect([...code.matchAll(/double (\w+) /g)].map((match) => match[1])).toEqual([
      "Name",
      "Name2",
      "Student2",
      "ToString2",
      "Field2nd",
      "Field",
    ]);
    expect(files.get("Program.cs")).toContain("PropertyNameCaseInsensitive = false;");
  });

  it("does not share a class with a list of the same type", () => {
    const other = createList({ name: "old", source: { file: "src/old.ts", line: 1 } });
    const body = {
      kind: "list" as const,
      items: [students, { kind: "stored" as const, list: other }],
    };
    const files = write([{ kind: "respond", status: 200, body }]);
    expect(files.get("Data/OldData.cs")).toContain("List<Student2> Old = new()");
  });
});

describe("a search", () => {
  const isFirst: Condition = { kind: "equals", input: id, to: 1 };

  it.each([
    ["first", "Find"],
    ["all", "FindAll"],
    ["position", "FindIndex"],
    ["any", "Exists"],
  ] as const)("for %s calls %s", (wanted, method) => {
    const code = write([send(search(wanted, isFirst))]).get("Controllers/AController.cs");
    expect(code).toContain(`Ok(StudentsData.Students.${method}(student => student.Id == 1));`);
  });

  const query: Operand = { kind: "input", from: "query", name: "q" };
  const note = property(item, "note", ["text", "null"]);
  const code = property(item, "code", ["text", "number"]);
  const isIn = property(item, "class", ["boolean", "missing"]);

  it.each<[string, Condition]>([
    ["student.Id == StudentsData.Students.Count", { kind: "equals", input: id, to: count }],
    ["student.Id != -1", { kind: "not", condition: { kind: "equals", input: id, to: -1 } }],
    ["student.Code is 5d", { kind: "equals", input: code, to: 5 }],
    [
      "Equals(student.Code, (double)StudentsData.Students.Count)",
      { kind: "equals", input: code, to: count },
    ],
    ["Equals(student.Note, q)", { kind: "equals", input: note, to: query }],
    ["student.Note == student.Note", { kind: "equals", input: note, to: note }],
    ['student.Note is not (null or "")', { kind: "filled", input: note }],
    ["student.Class is null", { kind: "missing", input: isIn }],
    ["!double.IsNaN(student.Id)", { kind: "not", condition: { kind: "no-number", input: id } }],
    ["student is not null", { kind: "filled", input: item }],
  ])("asks %s", (expected, condition) => {
    expect(writeCondition(condition)).toBe(expected);
  });

  it("does not use the name of a variable for the item", () => {
    const steps: Step[] = [
      { kind: "keep", name: "student", value: search("first", isFirst) },
      { kind: "keep", name: "index", value: search("position", isFirst) },
      send({ kind: "named", name: "index", can: ["number"] }),
    ];
    const other: NamedValue = { ...item, name: "student#2" };
    const inner = search("first", { kind: "filled", input: other });
    const code = write([
      { kind: "keep", name: "student", value: { ...inner, item: other } },
      ...steps.slice(1),
    ]).get("Controllers/AController.cs");
    expect(code).toContain(
      "var student = StudentsData.Students.Find(student2 => student2 is not null);",
    );
    // An int inside an \`object\` equals no double.
    expect(code).toContain("double index = StudentsData.Students.FindIndex(");
  });
});

describe("a function", () => {
  it("names the class of an item in its signature", () => {
    const called: FunctionModel = {
      name: "findOne",
      parameters: [
        { kind: "named", name: "all", can: ["items"], record: list },
        { kind: "named", name: "id", can: ["number"] },
      ],
      steps: [{ kind: "return", value: search("first", { kind: "filled", input: item }) }],
      result: ["item", "missing"],
      resultRecord: list,
      source: { file: "src/service.ts", line: 1 },
      comments: [],
      lostComments: [],
    };
    const call: Operand = { kind: "call", function: called, arguments: [students, count] };
    const code = write([send(call)]).get("Functions/ServiceFunctions.cs");
    expect(code).toContain("using Shop.Data;\nusing Student = Shop.Models.Student;\n\n");
    expect(code).toContain("public static Student? FindOne(List<Student> all, double id)");
  });
});

describe("a number", () => {
  it("is read from a text, and written into one, as JavaScript does", () => {
    const text: Operand = { kind: "input", from: "query", name: "n" };
    const number: Operand = { kind: "conversion", of: text, reads: "whole" };
    const start: Operand = { kind: "conversion", of: text, reads: "start" };
    const body = { kind: "text" as const, parts: [number, "-", start] };
    const files = write([{ kind: "respond", status: 200, body }]);
    expect(files.get("Controllers/AController.cs")).toContain(
      '$"{JsonNumbers.WriteNumber(n.ToNumber())}-{JsonNumbers.WriteNumber(n.ToInteger())}"',
    );
    expect([...files.keys()]).toContain("Support/NumberValues.cs");
  });
});
