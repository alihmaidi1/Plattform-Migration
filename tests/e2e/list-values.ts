import type { Request } from "./servers.js";

const tasks = `
// Deadlines are in days.
export const tasks: Task[] = [
  { id: 1, title: "Read", done: false, days: 0, tags: ["a", 1], owner: { name: "Sara" }, note: null },
  { id: 2, title: "", done: true, days: 1.5, tags: [], owner: { name: "Omar" }, note: "late", code: "7" },
  { id: 3, title: "Read", done: true, days: 1e21, tags: [null], owner: {}, note: "", code: 7 },
];

interface Task {
  id: number;
  title: string;
  done: boolean;
  days: number;
  tags: unknown[];
  owner: { name?: string };
  note: string | null;
  code?: string | number;
}

// A list without a type, with names that C# uses in its own way.
export let categories = [
  { class: "x", Equals: 1, "first-name": "A", name: "low", Name: "UP", big: 2147483648 },
  { class: "y", Equals: 2, name: "low", Name: "Up", big: -0.5, extra: true },
];
`;

const routes = `export const routes = [{ id: 1, from: "A" }];
export const programs: Program[] = [{ id: 1 }];`;

const service = `
import * as data from "./data.ts";
import { tasks as all } from "./data.ts";

export const findTask = (id: number) => all.find((task) => task.id === id);
export function findOpen() {
  const open = data.tasks.filter((task) => !task.done);
  return open;
}
export function describe(task: { title: string; id: number }) {
  return \`\${task.title} (\${task.id})\`;
}
export function count(list: unknown[]) {
  return list.length;
}
export function isThree(value: unknown) {
  return value === 3;
}
export function firstOf(title: string, isDone: boolean) {
  const task = all.find((task) => {
    return task.title === title && task.done === isDone;
  });
  return task;
}
`;

const app = `
import express from "express";
import { categories, tasks } from "./data.ts";
import { programs, routes } from "./route.ts";
import { count, isThree, describe, findOpen, findTask } from "./service.ts";
const app = express();
app.use(express.json());

app.get("/tasks", (req, res) => res.json(tasks));
app.get("/categories", (req, res) => res.json(categories));
app.get("/routes", (req, res) => res.json({ routes, programs }));
app.get("/open", (req, res) => res.json(findOpen()));
app.get("/number/:text", (req, res) => {
  const number = Number(req.params.text);
  const start = parseInt(req.params.text, 10);
  res.json({ number, start, plus: +req.params.text, text: \`\${number} \${start}\`, no: isNaN(number) });
});
app.get("/query-number", (req, res) =>
  res.json({ number: Number(req.query.n), start: Number.parseInt(req.query.n, 10) }),
);
app.get("/tasks/:id", (req, res) => {
  const task = findTask(Number(req.params.id));
  if (task === undefined) return res.status(404).json({ error: "none", id: Number(req.params.id) });
  const { title, days } = task;
  return res.json({ task, title, days, text: describe(task), code: task.code, note: task.note });
});
app.get("/unsafe/:id", (req, res) => {
  const task = tasks.find((one) => one.id === Number(req.params.id));
  res.json({ title: task.title });
});
app.get("/safe/:id", (req, res) => {
  const task = tasks.find((one) => one.id === Number(req.params.id));
  res.json({ title: task?.title, found: task !== undefined, task });
});
app.get("/places/:id", (req, res) => {
  const index = tasks.findIndex((task) => task.id === parseInt(req.params.id, 10));
  if (index === -1) return res.status(404).json({ index, has: tasks.some((task) => task.done) });
  res.json({ index, isSecond: index === 1, total: count(tasks), open: count(findOpen()) });
});
app.get("/titles", (req, res) => {
  res.json(tasks.filter((task) => task.title === req.query.title && task.done));
});
app.get("/codes", (req, res) => {
  const found = tasks.filter((task) => task.code === req.query.code);
  const filled = tasks.filter((task) => task.title);
  const none = tasks.filter((task) => task.note === null || task.days === 1.5);
  res.json({ found, filled, none });
});
app.post("/match", (req, res) => {
  const { id, code, count: wanted, done } = req.body;
  const byId = tasks.find((task) => task.id === id);
  const total = tasks.length;
  res.json({
    byId,
    codes: tasks.filter((task) => task.code === code),
    done: tasks.some((task) => task.done === done),
    isTotal: total === wanted,
    isLength: tasks.length === wanted,
    isSeven: tasks.filter((task) => task.code === 7),
  });
});
app.get("/int", (req, res) => {
  const all = tasks.length;
  res.json({
    count: isThree(tasks.length),
    kept: isThree(all),
    index: isThree(tasks.findIndex((task) => task.id === 9)),
    query: isThree(req.query.q),
    type: typeof tasks.length === "number",
  });
});
app.post("/int", (req, res) => res.json({ is: isThree(req.body.count) }));
app.get("/late", (req, res) => {
  const one = tasks.filter((task) => task.done).find((task) => task.id !== 2);
  if (!one) {
    res.json("none");
  } else {
    res.json(one);
  }
});
app.listen(process.env.PORT);
`;

export const listFiles = {
  "app.ts": app,
  "data.ts": tasks,
  "route.ts": routes,
  "service.ts": service,
};

/** Texts that `Number` and `parseInt` read in ways of their own. */
const numbers = [
  ..."1,2,3,4,0,-1,+2,-0,1.5,.5,5.,1e2,1E+21,1e-7,1e400,-1e400,0x1F,0X1f,-0x1,0x,0b101,0o17".split(
    ",",
  ),
  ..."1_0,1abc,12px,abc,Infinity,-Infinity,infinity,NaN,1n,1e,--1,9007199254740993".split(","),
  ...["%20", "%202%20", "%C2%A03", "%EF%BB%BF4", "%C2%855", "1%2C2", "%D9%A3", "0x20000000000003"],
  ...["1e99999999999", "123456789012345678901234567890", "+", "-", ".", "1%0A"],
];

export const listRequests: Request[] = [
  ...["/tasks", "/categories", "/routes", "/open", "/late", "/titles", "/codes", "/int"].map(get),
  ...["title=Read", "title=", "title=Read&title=Read", "TITLE=Read"].map((q) =>
    get(`/titles?${q}`),
  ),
  ...["code=7", "code=", "code=7&code=7", "code=x"].map((q) => get(`/codes?${q}`)),
  ...["", "?n=5", "?n=", "?n=5&n=6", "?n=x"].map((q) => get(`/query-number${q}`)),
  ...numbers.map((text) => get(`/number/${text}`)),
  ...["tasks", "unsafe", "safe", "places"].flatMap((path) =>
    ["1", "2", "3", "4", "2.0", "%202", "x", "3x"].map((id) => get(`/${path}/${id}`)),
  ),
  ...[
    { id: 1, code: "7", count: 3, done: true },
    { id: "1", code: 7, count: "3", done: "true" },
    { id: null, code: null, count: null, done: null },
    { id: [1], code: ["7"], count: 3.5, done: false },
    {},
  ].flatMap((body) =>
    ["/match", "/int"].map((path) => ({ method: "POST", path, sent: JSON.stringify(body) })),
  ),
];

function get(path: string): Request {
  return { method: "GET", path };
}
