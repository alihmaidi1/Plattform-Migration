import { describe, expect, it } from "vitest";
import { generateProject } from "../../src/generation/index.js";
import type {
  CounterModel,
  ListModel,
  NamedValue,
  NewItem,
  Operand,
  RouteModel,
  Step,
  Value,
} from "../../src/models/index.js";

const list: ListModel = {
  name: "students",
  itemName: "Student",
  fields: [
    { name: "id", can: ["number"], mayBeNaN: true },
    { name: "code", can: ["json"], mayBeNaN: true },
    { name: "note", can: ["text", "null"] },
  ],
  items: [{ id: 1, code: null, note: null }],
  source: { file: "src/students.ts", line: 2 },
  comments: [],
  lostComments: [],
};
const counter: CounterModel = {
  name: "nextId",
  start: 2,
  source: { file: "src/students.ts", line: 9 },
  comments: ["The next free ID."],
  lostComments: [],
};

const students: Operand = { kind: "stored", list };
const next: Operand = { kind: "next", counter, gives: "before" };
const text: Operand = { kind: "input", from: "path", name: "id" };
const number: Operand = { kind: "conversion", of: text, reads: "whole" };
const count: Operand = { kind: "count", of: students };
const student: NamedValue = {
  kind: "named",
  name: "student",
  can: ["item", "missing"],
  record: list,
};
const find: Step = {
  kind: "keep",
  name: "student",
  value: { kind: "at", in: students, index: { kind: "sum", of: count, add: -1 } },
};

function literal(value: string | number | null): Value {
  return { kind: "literal", value };
}

function create(fields: NewItem["fields"]): NewItem {
  return { kind: "new-item", list, fields };
}

function write(...steps: Step[]): Map<string, string> {
  const source = { file: "app.ts", line: 1 };
  const end: Step = { kind: "respond", status: 204, body: { kind: "nothing" } };
  const route: RouteModel = {
    method: "POST",
    path: "/a/{id}",
    source,
    steps: [...steps, end],
    comments: [],
    lostComments: [],
  };
  const { files } = generateProject("shop", [route], {
    withoutJson: "missing",
  });
  return new Map(files.map(({ path, content }) => [path, content]));
}

/** The body of the action, without its indent. */
function writeBody(...steps: Step[]): string {
  const code = write(...steps).get("Controllers/AController.cs") ?? "";
  const body = /\n {4}\{\n(.*)\n {4}\}/s.exec(code)?.[1] ?? "";
  return body.replace(/^ {8}/gm, "");
}

describe("a change", () => {
  it("creates an item of the class", () => {
    const item = create({ id: next, code: count, note: literal(null) });
    expect(writeBody({ kind: "add", to: students, item }))
      .toBe(`StudentsData.Students.Add(new Student
{
    Id = StudentsData.NextId++,
    Code = (double)StudentsData.Students.Count,
    Note = null,
});

return NoContent();`);
    expect(write({ kind: "add", to: students, item }).get("Controllers/AController.cs")).toContain(
      "using Shop.Data;\nusing Student = Shop.Models.Student;\n",
    );
  });

  it("tells null from a missing value, and an int from a double, in a field of any type", () => {
    const item = create({ id: literal(1), code: literal(5), note: literal("a") });
    const body = writeBody(find, { kind: "add", to: students, item }, set("code", literal(null)));
    expect(body).toContain("Code = 5d,");
    expect(body).toContain("student!.Code = JsonValues.JsonNull;");
  });

  function set(name: string, value: Value): Step {
    const can = list.fields.find((field) => field.name === name)?.can ?? [];
    return { kind: "set", of: student, name, value, can };
  }

  it.each<[string, Step]>([
    [
      "StudentsData.Students.Splice(id.ToNumber());",
      { kind: "run", value: { kind: "take", in: students, index: number } },
    ],
    ["StudentsData.NextId++;", { kind: "run", value: next }],
    ["++StudentsData.NextId;", { kind: "run", value: { ...next, gives: "after" } }],
    [
      "StudentsData.Students.SetAt(id.ToNumber(), student);",
      { kind: "put", in: students, index: number, item: student },
    ],
    ['student!.Note = "x";', set("note", literal("x"))],
    [
      "student!.Id = StudentsData.Students.Count + 1;",
      set("id", { kind: "sum", of: count, add: 1 }),
    ],
    [
      "student!.Code = (double)(StudentsData.Students.Count + 1);",
      set("code", { kind: "sum", of: count, add: 1 }),
    ],
  ])("is written as %s", (expected, step) => {
    const body = writeBody(find, step);
    expect(body).toContain(
      "var student = StudentsData.Students.At(StudentsData.Students.Count - 1);",
    );
    expect(body).toContain(`\n${expected}\n`);
  });

  it("of a field to the null of JSON brings the class that holds it", () => {
    const item = create({ id: next, code: literal(null), note: literal(null) });
    const code = write({ kind: "add", to: students, item }).get("Controllers/AController.cs");
    expect(code).toContain("using Shop.Support;");
    expect(code).toContain("Code = JsonValues.JsonNull,");
  });

  it("can give the name another list", () => {
    const files = write({ kind: "replace", list, by: students });
    expect(files.get("Controllers/AController.cs")).toContain(
      "StudentsData.Students = StudentsData.Students;",
    );
    expect(files.get("Data/StudentsData.cs")).toContain("public static List<Student> Students");
  });

  it("casts a value whose type was checked before", () => {
    const name: NamedValue = { kind: "named", name: "x", can: ["text"], declared: ["json"] };
    const body = { kind: "input", from: "body", name: "body" } as const;
    const keep: Step = { kind: "keep", name: "x", value: body };
    expect(writeBody(find, keep, set("note", name))).toContain("student!.Note = (string)x;");
  });

  it("does not take NaN for equal to itself", () => {
    const item: NamedValue = { kind: "named", name: "s", can: ["item"], record: list };
    const code = {
      kind: "property",
      of: item,
      name: "code",
      can: ["json"],
      withoutValue: "fails",
    } as const;
    const search = (isEqual: boolean): Step => {
      const equals = { kind: "equals", input: code, to: number } as const;
      const condition = isEqual ? equals : ({ kind: "not", condition: equals } as const);
      return {
        kind: "keep",
        name: "found",
        value: { kind: "search", wanted: "any", in: students, item, condition },
      };
    };
    expect(writeBody(search(true))).toContain(
      "s => s.Code is not double.NaN && Equals(s.Code, id.ToNumber())",
    );
    expect(writeBody(search(false))).toContain(
      "s => s.Code is double.NaN || !Equals(s.Code, id.ToNumber())",
    );
  });
});

describe("a project whose routes change data", () => {
  const files = write({ kind: "add", to: students, item: create({ id: next }) });

  it("holds the counters next to the lists", () => {
    expect(files.get("Data/StudentsData.cs")).toBe(`using Shop.Support;
using Student = Shop.Models.Student;

namespace Shop.Data;

public static class StudentsData
{
    // Source: src/students.ts:9
    // The next free ID.
    public static double NextId = 2;

    // Source: src/students.ts:2
    public static readonly List<Student> Students = new()
    {
        new()
        {
            Id = 1,
            Code = JsonValues.JsonNull,
            Note = null,
        },
    };
}
`);
  });

  it("answers one request at a time, after the body was read", () => {
    expect(files.get("Program.cs")).toMatch(
      /app\.UseJsonBody\(\);[^]*app\.UseOneAtATime\(\);[^]*app\.MapControllers\(\);/,
    );
    expect([...files.keys()]).toContain("Support/OneAtATime.cs");
  });

  it("does not when no route changes anything", () => {
    const reading = write(find);
    expect(reading.get("Program.cs")).not.toContain("OneAtATime");
    expect([...reading.keys()]).toContain("Support/ListValues.cs");
  });

  it("starts with a list without items", () => {
    const empty: ListModel = { ...list, items: [] };
    const code = write({
      kind: "add",
      to: { kind: "stored", list: empty },
      item: { ...create({ id: next }), list: empty },
    });
    expect(code.get("Data/StudentsData.cs")).toContain("List<Student> Students = new();\n");
  });
});
