import { expect, it } from "vitest";
import { generateProject } from "../../src/generation/index.js";
import type {
  FunctionModel,
  Input,
  NamedValue,
  RouteModel,
  Step,
  Value,
} from "../../src/models/index.js";

const id: Input = { kind: "input", from: "path", name: "student-id" };
const status: NamedValue = { kind: "named", name: "status", can: ["number"], numbers: [404] };
const data: NamedValue = { kind: "named", name: "data", can: ["object", "number"] };

function createFunction(name: string, changes: Partial<FunctionModel>): FunctionModel {
  const place = { source: { file: "src/send.ts", line: name.length }, comments: [] };
  return { name, parameters: [], steps: [], result: [], ...place, lostComments: [], ...changes };
}

function answer(called: FunctionModel, ...values: Value[]): Step {
  return { kind: "answer", call: { kind: "call", function: called, arguments: values } };
}

function generate(steps: Step[]) {
  const source = { file: "app.ts", line: 1 };
  const path = "/students/{student-id}";
  const route: RouteModel = { method: "GET", path, steps, source, comments: [], lostComments: [] };
  const { files, diagnostics } = generateProject("shop", [route]);
  expect(diagnostics).toEqual([]);
  const contents = new Map(files.map((file) => [file.path, file.content]));
  return {
    names: [...contents.keys()],
    controller: contents.get("Controllers/StudentsController.cs") ?? "",
    functions: contents.get("Functions/SendFunctions.cs") ?? "",
  };
}

const send = createFunction("send", {
  parameters: [data, status],
  steps: [{ kind: "respond", status, body: { kind: "record", fields: { data } } }],
  givesAnswers: true,
});

it("writes a function that answers with a status of its caller", () => {
  const { names, controller, functions } = generate([
    answer(
      send,
      { kind: "record", fields: { id, all: { kind: "list", items: [] } } },
      { kind: "literal", value: 404 },
    ),
  ]);
  expect(functions).toContain(`    // Source: src/send.ts:4
    public static IActionResult Send(object data, double status)
    {
        return Answers.Json((int)status, new
        {
            data = data,
        });
    }
`);
  expect(controller).toContain(`        return SendFunctions.Send(new
        {
            id = studentId,
            all = new object?[] { },
        }, 404);
`);
  expect(names).toContain("Support/Answers.cs");
});

it("writes a number as a double where the parameter can be anything", () => {
  const { controller } = generate([
    answer(send, { kind: "literal", value: 1 }, { kind: "literal", value: 404 }),
  ]);
  expect(controller).toContain("return SendFunctions.Send(1d, 404);");
});

it("passes the request and the values of the path on", () => {
  const request: NamedValue = { kind: "named", name: "request", can: ["text"] };
  const getId = createFunction("getId", {
    steps: [{ kind: "return", value: id }],
    result: ["text"],
    getsRequest: true,
  });
  const sendId = createFunction("sendId", {
    parameters: [request],
    steps: [
      {
        kind: "respond",
        status: 200,
        body: {
          kind: "list",
          items: [request, { kind: "call", function: getId, arguments: [] }],
        },
      },
    ],
    getsRequest: true,
    givesAnswers: true,
  });
  const { controller, functions } = generate([answer(sendId, { kind: "literal", value: "a" })]);
  expect(controller).toContain(`return SendFunctions.SendId(Request, studentId, "a");`);
  expect(functions).toContain(
    "public static IActionResult SendId(HttpRequest request, string studentId, string request2)",
  );
  expect(functions).toContain("GetId(request, studentId)");
  expect(functions).toContain("public static string GetId(HttpRequest request, string studentId)");
});
