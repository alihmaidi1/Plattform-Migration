import type { AcceptedDifference } from "./find-differences.js";
import type { Observed } from "./servers.js";

const PROBLEM = "application/problem+json; charset=utf-8";

const sends = (status: number, body: unknown): Observed => ({
  status,
  contentType: "application/json; charset=utf-8",
  body,
});

const showsPage = (status: number): Observed => ({ status, contentType: null, body: "" });

/** The answer of ASP.NET Core to a body that does not fit its DTO. `servers.ts` hides the trace. */
const refuses = (path: string, message: string): Observed => ({
  status: 400,
  contentType: PROBLEM,
  body: {
    type: "https://tools.ietf.org/html/rfc9110#section-15.5.1",
    title: "One or more validation errors occurred.",
    status: 400,
    errors: { body: ["The body field is required."], [path]: [message] },
    traceId: "new",
  },
});

const refusesType = (path: string, type: string, position: number): Observed =>
  refuses(
    path,
    `The JSON value could not be converted to ${type}. Path: ${path} | LineNumber: 0 | BytePositionInLine: ${String(position)}.`,
  );

const REFUSED_TYPE: Observed = {
  status: 415,
  contentType: PROBLEM,
  body: {
    type: "https://tools.ietf.org/html/rfc9110#section-15.5.16",
    title: "Unsupported Media Type",
    status: 415,
    traceId: "new",
  },
};

/**
 * The requests that ASP.NET Core may answer differently from Express, by the test that sends them (D-037).
 * Add one only when an accepted decision allows it, and both answers were seen from running servers.
 */
export const acceptedDifferences: Record<string, readonly AcceptedDifference[]> = {
  "HEAD and OPTIONS": [
    {
      request: { method: "HEAD", path: "/hello" },
      express: { status: 200, contentType: "application/json; charset=utf-8", body: "" },
      aspNet: { status: 404, contentType: null, body: "" },
      reason: "ASP.NET Core answers HEAD only when an action asks for it.",
    },
    {
      request: { method: "OPTIONS", path: "/hello" },
      express: { status: 200, contentType: "text/plain", body: "GET, HEAD, POST" },
      aspNet: { status: 404, contentType: null, body: "" },
      reason: "ASP.NET Core does not list the methods of a path by itself.",
    },
  ],
  "student-crud": [
    {
      request: { method: "POST", path: "/students", sent: '{"name":"Adam","age":"22"}' },
      express: sends(400, { message: "A name and an age are required." }),
      aspNet: refusesType("$.age", "System.Nullable`1[System.Double]", 25),
      reason: "The DTO says which type the field has.",
    },
  ],
  "broken and unusual bodies": [
    {
      request: { method: "POST", path: "/students", sent: "{ broken" },
      express: showsPage(400),
      aspNet: refuses(
        "$",
        "'b' is an invalid start of a property name. Expected a '\"'. Path: $ | LineNumber: 0 | BytePositionInLine: 2.",
      ),
      reason: "ASP.NET Core adds its own message.",
    },
    {
      request: { method: "POST", path: "/unknown", sent: "{ broken" },
      express: showsPage(400),
      aspNet: { status: 404, contentType: null, body: "" },
      reason: "ASP.NET Core reads a body only for an action that uses it.",
    },
    {
      request: {
        method: "POST",
        path: "/students",
        sent: "{}",
        headers: { "content-type": "application/json; charset=latin1" },
      },
      express: showsPage(415),
      aspNet: REFUSED_TYPE,
      reason: "ASP.NET Core adds its own message.",
    },
    {
      request: { method: "POST", path: "/students", sent: '{"name":"\\ud800","age":5}' },
      express: sends(201, { id: 4, name: "\ud800", age: 5, active: true }),
      aspNet: refusesType("$.name", "System.String", 16),
      reason: "No text of .NET can hold half of a surrogate pair.",
    },
    {
      request: { method: "DELETE", path: "/students/3", sent: "{ broken" },
      express: showsPage(400),
      aspNet: { status: 204, contentType: null, body: "" },
      reason: "ASP.NET Core reads a body only for an action that uses it.",
    },
    {
      request: { method: "POST", path: "/students", sent: '{"NAME":"Mona","age":5}' },
      express: sends(400, { message: "A name and an age are required." }),
      aspNet: sends(201, { id: 4, name: "Mona", age: 5, active: true }),
      reason: "ASP.NET Core ignores the case of field names.",
    },
    {
      request: { method: "POST", path: "/students", sent: `{"filler":"${"a".repeat(102_400)}"}` },
      express: showsPage(413),
      aspNet: sends(400, { message: "A name and an age are required." }),
      reason: "The limit of 100 KB belongs to express.json().",
    },
    {
      request: {
        method: "POST",
        path: "/students",
        sent: '{"name":"Z","age":5}',
        headers: { "content-type": "application/vnd.api+json" },
      },
      express: showsPage(500),
      aspNet: sends(201, { id: 6, name: "Z", age: 5, active: true }),
      reason: "ASP.NET Core also reads the types that end with +json.",
    },
    {
      request: {
        method: "POST",
        path: "/students",
        sent: '{"name":"Z","age":5}',
        headers: { "content-type": "application/json", "content-encoding": "x" },
      },
      express: showsPage(415),
      aspNet: sends(201, { id: 7, name: "Z", age: 5, active: true }),
      reason: "ASP.NET Core reads a body with an encoding that it does not know as it is.",
    },
    {
      request: {
        method: "POST",
        path: "/students",
        sent: '{"name":"Z","age":5}',
        headers: { "content-type": "application/json", "content-encoding": "gzip" },
      },
      express: showsPage(400),
      aspNet: { status: 500, contentType: null, body: "" },
      reason: "ASP.NET Core takes a body that it cannot unpack for a fault of its own.",
    },
  ],
  "reads bodies into classes": [
    {
      request: { method: "POST", path: "/items", sent: '{"name":"Ink","price":"3"}' },
      express: sends(400, { message: "A name and a price are required." }),
      aspNet: refusesType("$.price", "System.Nullable`1[System.Double]", 25),
      reason: "The DTO says which type the field has.",
    },
    {
      request: { method: "POST", path: "/items", sent: '{"name":"Ink","price":3,"note":7}' },
      express: sends(201, { id: 9, name: "Ink", price: 3, sold: false, note: 7 }),
      aspNet: refusesType("$.note", "System.String", 32),
      reason: "The DTO says which type the field has.",
    },
    {
      request: { method: "POST", path: "/items", sent: "[]" },
      express: sends(400, { message: "A name and a price are required." }),
      aspNet: refusesType("$", "BodyValues.DTOs.CreateItemDto", 1),
      reason: "The body is no object.",
    },
    {
      request: { method: "POST", path: "/items", sent: "" },
      express: sends(400, { message: "A name and a price are required." }),
      aspNet: refuses("", "A non-empty request body is required."),
      reason: "ASP.NET Core takes an empty body for none.",
    },
    {
      request: { method: "POST", path: "/items" },
      express: showsPage(500),
      aspNet: REFUSED_TYPE,
      reason: "ASP.NET Core reads only JSON.",
    },
    {
      request: {
        method: "POST",
        path: "/items",
        sent: '{"name":"Ink","price":3.5,"note":"red"}',
        headers: { "content-type": "text/plain" },
      },
      express: showsPage(500),
      aspNet: REFUSED_TYPE,
      reason: "ASP.NET Core reads only JSON.",
    },
    {
      request: { method: "PATCH", path: "/items/99", sent: '{"price":"3"}' },
      express: sends(404, { message: "Item not found." }),
      aspNet: refusesType("$.price", "System.Nullable`1[System.Double]", 12),
      reason: "The DTO says which type the field has.",
    },
    {
      request: { method: "PATCH", path: "/items/1", sent: '{"name":null}' },
      express: sends(200, {
        item: { id: 1, name: "Quill", price: 9, sold: true, note: "blue" },
        name: null,
        isFree: false,
        isSold: false,
      }),
      aspNet: sends(200, {
        item: { id: 1, name: "Quill", price: 9, sold: true, note: "blue" },
        isFree: false,
        isSold: false,
      }),
      reason: "A null counts as a missing field.",
    },
    {
      request: {
        method: "PUT",
        path: "/items/7",
        sent: '{"owner":"me","name":"Ink","price":null}',
      },
      express: sends(422, { error: "price must be a number" }),
      aspNet: sends(200, { text: "Ink!", cheap: true, name: "Ink" }),
      reason: "A null counts as a missing field.",
    },
    {
      request: { method: "PUT", path: "/items/7", sent: '{"owner":"you","price":true}' },
      express: sends(403, { owner: "you", id: "7" }),
      aspNet: refusesType("$.price", "System.Nullable`1[System.Double]", 27),
      reason: "The DTO says which type the field has.",
    },
  ],
  "gives req and res to its functions": [
    {
      request: { method: "POST", path: "/students", sent: '{"name":5}' },
      express: sends(422, { status: 422, message: { field: "name", got: 5 } }),
      aspNet: refusesType("$.name", "System.String", 9),
      reason: "The DTO says which type the field has.",
    },
    {
      request: { method: "POST", path: "/students", sent: '{"name":null}' },
      express: sends(422, { status: 422, message: { field: "name", got: null } }),
      aspNet: sends(422, { status: 422, message: { field: "name" } }),
      reason: "A null counts as a missing field.",
    },
    {
      request: { method: "POST", path: "/students", sent: '{"NAME":5}' },
      express: sends(422, { status: 422, message: { field: "name" } }),
      aspNet: refusesType("$.NAME", "System.String", 9),
      reason: "The DTO says which type the field has.",
    },
    {
      request: { method: "POST", path: "/students", sent: "[]" },
      express: sends(422, { status: 422, message: { field: "name" } }),
      aspNet: refusesType("$", "BodyValues.DTOs.StudentDto", 1),
      reason: "The body is no object.",
    },
    {
      request: { method: "POST", path: "/students" },
      express: showsPage(500),
      aspNet: REFUSED_TYPE,
      reason: "ASP.NET Core reads only JSON.",
    },
    {
      request: { method: "PUT", path: "/students/2", sent: '{"name":[1]}' },
      express: sends(200, { success: true, data: { id: 2, name: [1] } }),
      aspNet: refusesType("$.name", "System.String", 9),
      reason: "The DTO says which type the field has.",
    },
    {
      request: { method: "PUT", path: "/students/2" },
      express: showsPage(500),
      aspNet: REFUSED_TYPE,
      reason: "ASP.NET Core reads only JSON.",
    },
    {
      request: { method: "GET", path: "/students?at=end" },
      express: sends(200, {
        success: true,
        data: [
          { id: 2, name: [1] },
          { id: 3, name: "Lina" },
        ],
      }),
      aspNet: sends(200, {
        success: true,
        data: [
          { id: 2, name: "Omar" },
          { id: 3, name: "Lina" },
        ],
      }),
      reason: "An earlier change of the name to a list was refused.",
    },
  ],
  "keeps lists in memory": [
    {
      request: {
        method: "POST",
        path: "/int",
        sent: '{"id":"1","code":7,"count":"3","done":"true"}',
      },
      express: sends(200, { is: false }),
      aspNet: refusesType("$.count", "System.Nullable`1[System.Double]", 30),
      reason: "The DTO says which type the field has.",
    },
  ],
  "changes its lists": [
    {
      request: { method: "POST", path: "/students", sent: '{"name":"Max","age":"5"}' },
      express: sends(201, { id: 11, name: "Max", note: null, extra: null }),
      aspNet: refusesType("$.age", "System.Nullable`1[System.Double]", 23),
      reason: "The DTO says which type the field has.",
    },
    {
      request: { method: "POST", path: "/students", sent: '{"name":5}' },
      express: sends(400, { message: "Name is required" }),
      aspNet: refusesType("$.name", "System.String", 9),
      reason: "The DTO says which type the field has.",
    },
  ],
};
