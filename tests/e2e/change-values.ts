import type { Request } from "./servers.js";

const data = `
export interface Student {
  id: number;
  name: string;
  age?: unknown;
  note?: string | null;
  tags?: unknown;
  extra?: unknown;
}

// The first students.
export let students: Student[] = [
  { id: 1, name: "Sara", age: 20, note: null },
  { id: 2, name: "Omar", note: null },
  { id: 3, name: "Lina", age: 25, note: "x" },
];

// The next free ID.
let nextId = students.length + 1;

export function addStudent(name: string, age: unknown) {
  const student = { id: nextId++, name, age, note: null, extra: null };
  students.push(student);
  return student;
}
export function removeStudent(id: number) {
  const index = students.findIndex((student) => student.id === id);
  if (index === -1) return false;
  students.splice(index, 1);
  return true;
}
export function clearNotes(name: string): void {
  students = students.filter((student) => student.name !== name);
}
`;

const orders = `
interface Order { id: number; item: unknown; count: unknown; done: boolean; at?: number }
export const orders: Order[] = [];
export let lastOrder = 0;
export const next = () => ++lastOrder;
export const tasks = [{ id: 1, title: "a", rank: 5, state: "open" }];
`;

const app = `
import express from "express";
import { addStudent, clearNotes, removeStudent, students } from "./data.ts";
import type { Student } from "./data.ts";
import { next, orders, tasks } from "./orders.ts";
const app = express();
app.use(express.json());

app.get("/students", (req, res) => res.json(students));
app.get("/orders", (req, res) => res.json({ orders, total: orders.length }));
app.get("/tasks", (req, res) => res.json(tasks));

app.post("/students", (req, res) => {
  const { name, age } = req.body;
  if (typeof name !== "string" || name === "") {
    return res.status(400).json({ message: "Name is required" });
  }
  if (typeof age === "number") return res.status(201).json(addStudent(name, age));
  res.status(201).json(addStudent(name, req.query.age));
});
app.post("/any/students", (req, res) => {
  const { name, age } = req.body;
  // Nobody can tell the type of this field, so the body can be anything.
  if (req.body.isTest) return res.json("test");
  if (typeof name !== "string" || name === "") {
    return res.status(400).json({ message: "Name is required" });
  }
  if (typeof age === "number") return res.status(201).json(addStudent(name, age));
  res.status(201).json(addStudent(name, req.query.age));
});
app.put("/students/:id", (req, res) => {
  const student = students.find((one) => one.id === Number(req.params.id));
  if (!student) return res.status(404).json({ message: "Student not found" });
  student.name = req.body.name;
  student.tags = req.body.tags;
  student.extra = req.body.name;
  res.json(student);
});
app.patch("/students/:id", (req, res) => {
  const student = students.find((one) => one.id === parseInt(req.params.id, 10));
  if (!student) return res.sendStatus(204);
  const before = student.name;
  if (req.body.name !== undefined) student.name = req.body.name;
  if (req.body.note) {
    student.note = "changed";
  } else {
    student.note = null;
  }
  res.json({ before, after: student.name, student });
});
app.delete("/students/:id", (req, res) => {
  if (!removeStudent(Number(req.params.id))) return res.status(404).json({ message: "None" });
  res.status(204).send();
});
app.delete("/names/:name", (req, res) => {
  const before = students;
  const total = students.length;
  clearNotes(req.params.name);
  res.json({ total, left: students.length, before: before.length });
});
const nameOf = (student: Student) => student.name;
const rename = (student: Student) => { student.name = "renamed"; return "done"; };
app.post("/names/:id", (req, res) => {
  const student = students.find((one) => one.id === Number(req.params.id));
  if (!student) return res.status(404).json("none");
  const before = { name: nameOf(student) };
  const wasNew = !(nameOf(student) !== "New");
  const unused = { result: rename(student) };
  res.json({ before, wasNew, after: nameOf(student) });
});
app.post("/fail/:id", (req, res) => {
  const student = students.find((one) => one.id === Number(req.params.id));
  student.name = "x";
  res.status(204).end();
});

app.post("/orders", (req, res) => {
  orders.push({ id: next(), item: req.body.item, count: req.body.count, done: false });
  const last = orders[orders.length - 1];
  if (last) return res.status(201).json(last);
  res.json(0);
});
app.put("/orders/:id", (req, res) => {
  const index = orders.findIndex((order) => order.id === Number(req.params.id));
  if (index === -1) return res.status(404).json("none");
  res.json(index);
});
app.post("/rank/:n", (req, res) => {
  orders.push({ id: 100, item: Number(req.params.n), count: "n", done: false });
  const order = orders[orders.length - 1];
  const value = order.item;
  res.json({ same: orders.some((one) => one.item === Number(req.params.n)), again: orders.some((one) => one.item !== value && one.id === 100) });
});
app.put("/put/:id", (req, res) => {
  const index = orders.findIndex((order) => order.id === Number(req.params.id));
  const order = { id: Number(req.params.id), item: null, count: orders.length + 1, done: true, at: 1.5 };
  orders[index] = order;
  res.json({ index, order, is: orders.some((one) => one.item === null) });
});
app.post("/find", (req, res) => {
  const { item, count } = req.body;
  res.json({
    items: orders.filter((order) => order.item === item),
    counts: orders.filter((order) => order.count === count),
    three: orders.filter((order) => order.count === 3),
    nan: orders.filter((order) => order.count === Number(req.query.n)),
    filled: orders.filter((order) => order.item),
  });
});
app.delete("/at/:index", (req, res) => {
  const removed = orders.splice(Number(req.params.index), 1)[0];
  if (!removed) return res.status(404).json({ message: "none" });
  const order = orders[Number(req.params.index)];
  res.json({ removed, order, left: orders.length });
});
app.post("/tasks/:rank", (req, res) => {
  const last = tasks[tasks.length - 1];
  const id = last.id + 1;
  const count = tasks.length;
  tasks.push({ id, title: \`Task \${id}\`, rank: Number(req.params.rank), state: "new" });
  last.state = "old";
  const [first] = tasks.splice(count - 3, 1);
  res.json({ id, count, now: tasks.length, first: first?.title, same: tasks.some((t) => t.rank === Number(req.params.rank)) });
});
app.listen(process.env.PORT);
`;

/** An Express app whose routes change the lists that it holds in memory. */
export const changeFiles = { "app.ts": app, "data.ts": data, "orders.ts": orders };

/** The order counts, because each request finds what the ones before it left. */
const newStudents = [
  { name: "Ali", age: 30 },
  { name: "Zoe" },
  { name: "Max", age: "5" },
  { name: "" },
  { name: 5 },
  { name: null },
  {},
];

export const changeRequests: Request[] = [
  get("/students"),
  ...newStudents.map((body) => send("POST", "/any/students", body)),
  get("/students"),
  ...[{ name: "New", tags: ["a", 1] }, { name: 5, tags: null }, { name: null }, {}].flatMap(
    (body) => [send("PUT", "/students/2", body), get("/students")],
  ),
  send("PUT", "/students/99", {}),
  send("PUT", "/students/x", { name: "x" }),
  ...[{ name: "P", note: 1 }, { note: 0 }, {}, { name: null, note: null }].map((body) =>
    send("PATCH", "/students/3", body),
  ),
  send("PATCH", "/students/77", {}),
  get("/students"),
  ...["1", "1", "x", "4.0"].map((id) => send("DELETE", `/students/${id}`)),
  send("POST", "/students", { name: "After" }),
  get("/students"),
  ...["Zoe", "Zoe", "nobody"].map((name) => send("DELETE", `/names/${name}`)),
  send("POST", "/students", { name: "Last" }),
  ...["3", "50"].map((id) => send("POST", `/names/${id}`)),
  ...["3", "50"].map((id) => send("POST", `/fail/${id}`)),
  get("/students"),
  get("/orders"),
  ...[
    { item: "a", count: 3 },
    { item: 3, count: "3" },
    { item: null },
    {},
    { item: { a: [1, null] }, count: false },
    { item: "", count: 0 },
    { item: [1], count: 1e21 },
  ].map((body) => send("POST", "/orders", body)),
  get("/orders"),
  ...["2", "9", "x"].flatMap((id) => [send("PUT", `/put/${id}`), get("/orders")]),
  ...[{ item: "a", count: 3 }, { item: null, count: null }, {}, { item: 3, count: 8 }].flatMap(
    (body) => ["", "?n=3", "?n=8"].map((query) => send("POST", `/find${query}`, body)),
  ),
  ...["1", "-2", "1.7", "99", "x", "-99", "0", "0", "0", "0"].map((index) =>
    send("DELETE", `/at/${index}`),
  ),
  ...["5", "x", "5"].map((n) => send("POST", `/rank/${n}`)),
  send("POST", "/orders", { item: "again" }),
  get("/orders"),
  ...["1", "x", "2.5", "x", "7"].flatMap((rank) => [send("POST", `/tasks/${rank}`), get("/tasks")]),
  // Some of these do not fit their class, so the lists differ from here on.
  ...newStudents.map((body) => send("POST", "/students", body)),
];

function get(path: string): Request {
  return { method: "GET", path };
}

function send(method: string, path: string, body: unknown = {}): Request {
  return { method, path, sent: JSON.stringify(body) };
}
