import type { Request } from "./servers.js";

const responses = `
import type { Request, Response } from "express";
import { students } from "./data.ts";

/** Nobody has this ID. */
export function sendNotFound(res: Response) {
  res.status(404).json({ message: "Student not found." });
}

export const sendError = (res: Response, status: number, message: unknown) =>
  res.status(status).json({ status, message });

export function sendOk(res: Response, data: unknown, status: number) {
  return res.status(status).json({ success: true, data });
}

export function sendWhole(data: unknown, res: Response): void {
  if (!data) {
    sendError(res, 400, "Nothing to send");
    return;
  }
  res.json(data);
}

// Gets an item in one call and anything in another.
export function sendData(res: Response, data: unknown) {
  if (!data) return res.status(404).json({ none: true, data });
  res.json({ data });
}

export function sendEmpty(_request: Request, res: Response) {
  res.status(204).end();
}

// Reads the path and passes it on.
export function sendMissing(req: Request, res: Response, what: string) {
  if (req.query.short) return sendNotFound(res);
  sendError(res, 404, \`\${what} \${req.params.id} is not there.\`);
}

export function deny(req: Request, res: Response) {
  return res.status(403).json({ denied: req.query.key });
}

export function answerOne(request: Request, response: Response) {
  const student = findWanted(request);
  if (!student) return sendMissing(request, response, "Student");
  return sendOk(response, student, 200);
}

export function findWanted(req: Request) {
  const id = getId(req);
  return students.find((student) => student.id === id);
}

export function getId(req: Request) {
  return Number(req.params.id);
}

export function hasKey(req: Request, key: string) {
  return req.query.key === key;
}

export function getName(request: Request) {
  return request.body.name;
}

export function getLimit(limit: number) {
  if (limit === 10) return "ten";
  return { limit };
}
`;

const data = `
export const students = [{ id: 1, name: "Sara" as unknown }, { id: 2, name: "Omar" }];
export let nextId = 3;
export function takeId() {
  return nextId++;
}
`;

const app = `import express from "express";
import type { NextFunction, Request, Response } from "express";
import { students, takeId } from "./data.ts";
import * as send from "./responses.ts";
import { answerOne, deny, findWanted, getLimit, getName, hasKey, sendError } from "./responses.ts";

const app = express();
app.use(express.json());

function checkKey(req: Request, res: Response, next: NextFunction) {
  if (hasKey(req, "bad")) return deny(req, res);
  if (hasKey(req, "none")) sendError(res, 401, "No key");
  else next();
}
`;

const routes = `
app.use("/private", deny);
app.use("/students", checkId);
app.get("/students", (req, res) => send.sendOk(res, students, 200));
app.get("/students/:id", answerOne);
app.get("/short/:id", (req, res) => answerOne(req, res));
app.post("/students", (req, res) => {
  const name = getName(req);
  if (typeof name !== "string") return sendError(res, 422, { field: "name", got: name });
  const student = { id: takeId(), name };
  students.push(student);
  send.sendOk(res, { student, count: students.length, list: [1, name, { deep: [name] }] }, 201);
});
app.post("/data", (req, res) => send.sendData(res, req.body.data));
app.get("/data/:id", (req, res) => send.sendData(res, findWanted(req)));
app.put("/students/:id", (req, res) => {
  const student = findWanted(req);
  if (!student) {
    send.sendNotFound(res);
    return;
  }
  student.name = getName(req);
  send.sendOk(res, student, 200);
});
app.delete("/students/:id", (req, res) => {
  const index = students.findIndex((student) => student.id === Number(req.params.id));
  if (index === -1) send.sendMissing(req, res, "The student");
  else {
    students.splice(index, 1);
    send.sendEmpty(req, res);
  }
});
app.get("/whole", (req, res) => send.sendWhole(req.query.value, res));
app.get("/fixed", (req, res) => send.sendOk(res, { a: 1.5, b: [], c: null }, 200));
app.get("/number", (req, res) => send.sendOk(res, 12, 202));
app.get("/text", (req, res) => send.sendOk(res, "text", 200));
app.get("/list", (req, res) => send.sendOk(res, [1, "two", { three: 3 }], 200));
app.get("/template", (req, res) => sendError(res, 418, \`Key: \${req.query.key}\`));
app.get("/limits", (req, res) => res.json([getLimit(10), getLimit(2.5), getLimit(-1)]));
app.use((req, res) => sendError(res, 404, "No page"));

app.listen(Number(process.env.PORT ?? 3000));
`;

const check = `
function checkId(req: Request, res: Response, next: NextFunction) {
  if (req.query.stop) return send.sendWhole(req.query.stop, res);
  next();
}
`;

/** An Express project whose functions get `req` and `res` from other functions. */
export const helperFiles = {
  "app.ts": `${app}app.use(checkKey);\n${routes}${check}`,
  "responses.ts": responses,
  "data.ts": data,
};

export const helperRequests: Request[] = [
  ...["/students", "/students/1", "/students/9", "/students/x?short=1", "/short/2", "/short/7"],
  ...["?key=bad", "?key=none", "?key=a&key=b", "?stop=now", "?stop=", "?stop=a&stop=b"].flatMap(
    (query) => [`/students${query}`, `/students/1${query}`, `/short/1${query}`],
  ),
  ...["/private", "/private/more?key=1", "/whole", "/whole?value=a", "/whole?value=a&value=b"],
  ...["/fixed", "/number", "/text", "/list", "/template", "/template?key=1", "/limits", "/none"],
]
  .map((path): Request => ({ method: "GET", path }))
  .concat(
    [{ name: "Lina" }, { name: 5 }, { name: null }, { NAME: 5 }, {}, []].map((body) =>
      send("POST", "/students", body),
    ),
    [
      ...["/data/1", "/data/9"].map((path) => ({ method: "GET", path })),
      ...[0, 1, "", "a", null, false, true, [], {}, { a: 1 }, undefined].map((data) =>
        send("POST", "/data", { data }),
      ),
      { method: "POST", path: "/students" },
      { method: "POST", path: "/students", sent: "{ broken" },
      { method: "GET", path: "/students" },
      send("PUT", "/students/2", { name: [1] }),
      send("PUT", "/students/8", { name: "x" }),
      { method: "PUT", path: "/students/2" },
      { method: "DELETE", path: "/students/1" },
      { method: "DELETE", path: "/students/1" },
      { method: "DELETE", path: "/students/1?short=yes" },
      { method: "PATCH", path: "/students/2" },
      { method: "GET", path: "/students?at=end" },
    ],
  );

function send(method: string, path: string, body: unknown): Request {
  return { method, path, sent: JSON.stringify(body) };
}
