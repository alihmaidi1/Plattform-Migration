import type { Request } from "./servers.js";

const checks = `
import type { NextFunction, Request, Response } from "express";
import { isBanned, students } from "./data.ts";

// The key comes with the query.
export function checkKey(req: Request, res: Response, next: NextFunction) {
  const { key } = req.query;
  if (!key) {
    return res.status(401).json({ message: "A key is required.", key: null });
  }
  if (key === "admin" || key === "user") return next();
  res.status(403).json({ message: \`The key \${key} is not known.\` });
}

export const checkAdmin = (req: Request, res: Response, next: NextFunction) => {
  if (req.query.key !== "admin") res.status(403).json("Only for admins");
  else next();
};

export function checkId(req: Request, res: Response, next: NextFunction) {
  const id = Number(req.params.id);
  const answer = Number.isNaN(id);
  if (answer) {
    res.status(400).json({ id: req.params.id, request: req.query.request });
    return;
  }
  next();
}

export function findOne(req: Request, res: Response, next: NextFunction): void {
  const student = students.find((one) => one.id === Number(req.params.id));
  if (!student) {
    res.status(404).json({ message: "Student not found." });
    return;
  }
  next();
  return;
}

export function validateStudent(req: Request, res: Response, next: NextFunction) {
  const { name, age } = req.body;
  if (typeof name !== "string" || name === "") return res.status(422).json({ field: "name", got: name });
  if (isBanned(name)) return res.sendStatus(204);
  if (age === undefined) return res.json({ ignored: true, body: req.body });
  return next();
}

export const pass = (req: Request, res: Response, next: NextFunction) => next();
export default (req: Request, res: Response) => res.status(404).json({ message: "Nothing here." });
`;

const data = `
export let visits = 0;
export const students = [{ id: 1, name: "Sara", age: 20 as unknown }];
export function isBanned(name: string) {
  return name === "Eve";
}
export function addVisit() {
  return ++visits;
}
`;

const app = `import express from "express";
import type { NextFunction, Request, Response } from "express";
import notFound, { checkAdmin, checkId, checkKey, findOne, pass, validateStudent } from "./checks.ts";
import { addVisit, students, visits } from "./data.ts";

const app = express();

// Above the reader of the body.
app.use("/closed", (req, res) => res.status(503).json({ closed: true }));
app.use("/counted", (_req, _res, next) => {
  addVisit();
  next();
});
app.use(express.json());
app.use("/Admin/", checkKey, checkAdmin);
app.use("/", pass);

app.get("/health", (req, res) => res.json("ok"));
app.get("/visits", (req, res) => res.json({ visits }));
app.get("/counted/:answer", checkAnswer, (req, res) => {
  const answer = req.params.answer;
  res.json({ answer, visits });
});
function checkAnswer(req: Request, res: Response, next: NextFunction) {
  if (req.params.answer === "0") res.status(400).json({ zero: true });
  else next();
}

// From here on, everybody needs a key.
app.use(checkKey);
app.use("/students", (req, res, next) => {
  if (req.query.block) return res.status(429).json({ block: req.query.block });
  next();
});

app.get("/students", (req, res) => res.json(students));
app.get("/students/:id", checkId, findOne, (req, res) => {
  res.json({ found: students.find((student) => student.id === Number(req.params.id)) });
});
app.post(
  "/students",
  validateStudent,
  (req, res, next) => {
    if (req.body.name === "Max") return res.status(409).json({ taken: "Max" });
    next();
  },
  (req, res) => {
    const { name, age } = req.body;
    students.push({ id: students.length + 1, name, age });
    res.status(201).json(students);
  },
);
app.put("/students/:id", checkId, validateStudent, (req, res) => res.json({ sent: req.body }));
app.get("/admin/report", (req, res) => res.json({ report: 1 }));
app.get("/closed/later", (req, res) => res.json("never"));
app.get("/other/:id", checkId, (req, res) => res.json(req.params.id));

app.use("/quiet", (req, res) => res.status(204).end());
app.use(notFound);

app.listen(Number(process.env.PORT ?? 3000));
`;

/** An Express project whose functions run before, between and after the routes. */
export const middlewareFiles = { "app.ts": app, "checks.ts": checks, "data.ts": data };

export const middlewareRequests: Request[] = [
  ...["/health", "/HEALTH/", "/visits", "/closed", "/closed/later", "/Closed/x/y", "/closedown"],
  ...["/counted", "/counted/0", "/counted/5", "/Counted/x/y", "/countedness", "/visits"],
  ...["", "?key=", "?key=user", "?key=admin", "?key=x", "?key=a&key=b", "?KEY=admin"].flatMap(
    (query) =>
      ["/admin", "/admin/report", "/ADMIN/report/", "/administrator", "/students", "/"].map(
        (path) => `${path}${query}`,
      ),
  ),
  ...["1", "2", "x", "", "%20", "x?request=1", "1.0"].flatMap((id) => {
    const separator = id.includes("?") ? "&" : "?";
    return ["students", "other"].map((name) => `/${name}/${id}${separator}key=user`);
  }),
  ...["/students?block=1", "/students/1?block=1&key=user", "/students/a/b?key=user&block=x"],
  ...["/quiet?key=user", "/quiet/more?key=user", "/quiet", "/unknown?key=user", "/unknown"],
]
  .map((path): Request => ({ method: "GET", path }))
  .concat(
    [
      { name: "Lina", age: 3 },
      { name: "Max", age: 3 },
      { name: "Eve" },
      { name: "Omar" },
      { name: "" },
      { name: 5 },
      { name: null, age: null },
      {},
    ].flatMap((body) => [
      send("POST", "/students?key=user", body),
      send("PUT", "/students/1?key=user", body),
      send("PUT", "/students/x?key=user", body),
      send("POST", "/students", body),
    ]),
    ["/students?key=user", "/health", "/closed", "/counted/1", "/visits", "/unknown"].map(
      (path) => ({ method: "POST", path, sent: "{ broken" }),
    ),
    ["PUT", "PATCH", "DELETE"].flatMap((method) =>
      ["/health", "/closed", "/students?key=user", "/students", "/quiet?key=admin"].map((path) =>
        send(method, path, {}),
      ),
    ),
    [
      { method: "GET", path: "/students?key=admin" },
      { method: "GET", path: "/visits" },
    ],
  );

function send(method: string, path: string, body: unknown): Request {
  return { method, path, sent: JSON.stringify(body) };
}
