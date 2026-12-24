import type { Request } from "./servers.js";

/** An Express app whose handlers and checks stand in files of their own. */
export const functionFiles: Record<string, string> = {
  "app.ts": `import express from "express";
import { createStudent as create, getStudent, listStudents } from "./students/students.controller.ts";
import * as search from "./search/index.ts";
import getStatus from "./status.ts";
import { greet } from "./user.ts";
const app = express();
app.get("/students", listStudents);
app.get("/students/:id", getStudent);
app.post("/students/:id", create);
app.get("/search", search.search);
app.get("/search/:text", search.searchPath);
app.get("/status", getStatus);
app.get("/greet/:name", (req, res) => { res.json(greet(req.params.name)); });
app.get("/local", local);
app.get("/page/:page", (req, res) => {
  const page = greet(req.params.page);
  if (req.query.twice) {
    const page = greet("twice");
    return res.json({ page });
  }
  res.json({ page, again: greet("again") });
});
function local(req, res) { res.json("local"); }
app.listen(Number(process.env.PORT));
`,
  "students/students.controller.ts": `import type { Request, Response } from "express";
import { describeStudent, isKnown, validateId } from "./rules.ts";
/** One student. */
export function getStudent(req: Request, res: Response) {
  const { id } = req.params;
  const error = validateId(id);
  if (error) {
    return res.status(400).json({ error });
  }
  if (!isKnown(id)) return res.status(404).json({ error: "Not found", id });
  res.json(describeStudent(id, "Sara"));
}
export const listStudents = (req: Request, res: Response) => {
  const problem = validateId(req.query.id);
  res.json({ problem, known: isKnown(req.query.id), text: \`\${problem}\`, both: isKnown("1") && isKnown(req.query.id) });
};
export const createStudent = async (req: Request, res: Response): Promise<void> => {
  res.status(201).json([validateId(req.params.id), describeStudent(req.params.id, "x")]);
};
`,
  "students/rules.ts": `import { greet } from "../user.ts";
/** The reason why an ID is not accepted. */
export function validateId(id: unknown) {
  if (id === undefined) return "ID is missing";
  if (typeof id !== "string") return "One ID only";
  if (id === " ") return \`Blank: "\${id}"\`;
}
export const isKnown = (id: unknown): boolean => id === "1" || id === "2";
export function describeStudent(id: string, name: string) {
  const greeting = greet(name);
  if (id === "2") {
    return { id, name, greeting, nested: { list: [id, null, 1.5], known: isKnown(id) } };
  } else {
    return { id, name, greeting };
  }
}
`,
  "search/index.ts": `import type { Request, Response } from "express";
const check = (q: any, size: any) => {
  if (!q) return { status: "q is required", q };
  if (size === "a") return { status: "same" };
  return null;
};
const isSame = (one: any, other: any) => typeof other === "string" && other !== "" && one !== "y";
const isEmpty = (text?: string) => !text;
const first = (one: any) => one;
function always(text: any) { return "always"; }
const kind = (text: any) => {
  if (text === "a") return true;
  if (text === "b") return 1;
  if (text === "c") return undefined;
  return [text];
};
export const search = (req: Request, res: Response) => {
  const { q, size } = req.query;
  const problem = check(q, size);
  if (problem) return res.status(400).json(problem);
  if (check(q, "10") !== null) return res.status(409).json({ q, size });
  res.json({ q: first(q), size: first(size), none: problem, empty: isEmpty(size as string), text: \`\${first(size)}\`, a: always(q), kind: kind(q) });
};
export const searchPath = (req: Request, res: Response) => {
  const value = req.params.text;
  if (first(first(value)) === value) return res.json(["x", first("y")]);
  if (first(req.query.a) === undefined) return res.json({ value });
  res.json({ equal: isSame(value, req.query.b), missing: first(req.query.c) === undefined });
};
`,
  "status.ts": `export default (req, res) => { res.json({ status: "ok" }); };`,
  "user.ts": `export function greet(name: string): string {
  return \`Hello, \${name}!\`;
}
`,
};

export const functionRequests: Request[] = [
  "/students",
  "/students?id=1",
  "/students?id=3",
  "/students?id=1&id=2",
  "/students?id=%20",
  "/students/1",
  "/students/2",
  "/students/3",
  "/students/%20",
  "/search",
  "/search?q=",
  "/search?q=a",
  "/search?q=a&size=a",
  "/search?q=b&size=5",
  "/search?q=c&size=1&size=2",
  "/search?q=d&q=e",
  "/search?q=10",
  "/search/x",
  "/search/z",
  "/search/z?a=1",
  "/search/z?a=1&b=z&c=1",
  "/status",
  "/greet/Sara",
  "/greet/%D8%B3",
  "/local",
  "/page/7",
  "/page/7?twice=1",
]
  .map((path) => ({ method: "GET", path }))
  .concat([
    { method: "POST", path: "/students/2" },
    { method: "POST", path: "/students/%20" },
    { method: "PUT", path: "/students/2" },
  ]);
