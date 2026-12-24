import { gzipSync } from "node:zlib";
import type { Request } from "./servers.js";

/** An Express app whose bodies have fields of certain types, next to one that can be anything. */
export const dtoFiles: Record<string, string> = {
  "app.ts": `import express from "express";
import { checkItem, checkOwner, describe, isCheap, nameOf } from "./checks.ts";
const app = express();
app.use(express.json());

const items = [{ id: 1, name: "Pen", price: 2, sold: false, note: "blue" }];
let nextId = 2;

app.get("/items", (req, res) => res.json(items));
// Uses the fields without constants, and one that is not checked.
app.post("/items", (req, res) => {
  if (typeof req.body.name !== "string" || typeof req.body.price !== "number") {
    return res.status(400).json({ message: "A name and a price are required." });
  }
  const item = {
    id: nextId++, name: req.body.name, price: req.body.price, sold: false, note: req.body.note,
  };
  items.push(item);
  res.status(201).json(item);
});
// Only values that count as no, and changes of single fields.
app.patch("/items/:id", (req, res) => {
  const item = items.find((one) => one.id === Number(req.params.id));
  if (!item) return res.status(404).json({ message: "Item not found." });
  const { name, price, sold } = req.body;
  if (name) item.name = name;
  if (price) item.price = price;
  if (sold) item.sold = sold;
  res.json({ item, name, price, sold, isFree: price === 0, isSold: sold === true });
});
// The checks stand in functions, which get the request or the body.
app.put("/items/:id", checkOwner, (req, res) => {
  const error = checkItem(req.body);
  if (error) return res.status(422).json({ error });
  res.json({ text: describe(req.body), cheap: isCheap(req.body.price), name: nameOf(req) });
});
app.post("/auth/login", (req, res) => {
  const { user, password } = req.body;
  if (user !== "admin" || password !== "secret") return res.status(401).json("Wrong password");
  res.json({ user, isShort: password === "x" });
});
// Two fields that differ only in case, and names that are no names in C#.
app.post("/names", (req, res) => {
  const { id, ID, "first-name": first, class: group } = req.body;
  const isText = typeof id === "string" && typeof ID === "string";
  res.json({ isText, same: id === "a", id, ID, first: first === "x", group: group === 5 });
});
// Everything of this body is used, so nothing is known of it.
app.post("/echo", (req, res) => res.json({ body: req.body }));
app.listen(Number(process.env.PORT));
`,
  "checks.ts": `import type { NextFunction, Request, Response } from "express";

export function checkOwner(req: Request, res: Response, next: NextFunction) {
  if (req.body.owner !== "me") return res.status(403).json({ owner: req.body.owner, id: req.params.id });
  next();
}
export function checkItem(item: any) {
  const { name, price } = item;
  if (typeof name !== "string" || name === "") return "name must be a text";
  if (price !== undefined && typeof price !== "number") return "price must be a number";
  return null;
}
export const describe = (item: any) => {
  if (typeof item.name !== "string") return "nothing";
  return \`\${item.name}!\`;
};
export const isCheap = (price: any) => { if (!price) return true; return price === 1; };
export const nameOf = (req: Request) => req.body.name;
`,
};

const json = { "content-type": "application/json" };
const pen = '{"name":"Ink","price":3.5,"note":"red"}';

export const dtoRequests: Request[] = [
  // The project works like the Express one for bodies that fit.
  ...[
    pen,
    '{"name":"Cap","price":0}',
    '{"name":"Cup","price":-1e21,"other":[1,{"a":null}]}',
    '{"name":"\\ud83d\\ude00 é <b> \\u0000","price":1e400}',
    '{"price":1,"name":"a","name":"b"}',
    "{}",
    '{"name":"Ink"}',
    '{"name":null,"price":1}',
  ].map((sent) => ({ method: "POST", path: "/items", sent })),
  {
    method: "POST",
    path: "/items",
    sent: gzipSync(pen),
    headers: { ...json, "content-encoding": "gzip" },
  },
  {
    method: "POST",
    path: "/items",
    sent: Buffer.from(pen, "utf16le"),
    headers: { "content-type": "application/json; charset=utf-16le" },
  },
  ...[
    '{"name":"Quill","price":9,"sold":true}',
    '{"name":"","price":0,"sold":false}',
    "{}",
    '{"sold":true}',
  ].map((sent) => ({ method: "PATCH", path: "/items/1", sent })),
  { method: "PATCH", path: "/items/99", sent: "{}" },
  ...[
    '{"owner":"me","name":"Ink","price":1}',
    '{"owner":"me","name":"Ink","price":0}',
    '{"owner":"me","name":"Ink"}',
    '{"owner":"me","name":"","price":2}',
    '{"owner":"me"}',
    '{"owner":"you","name":"Ink"}',
    "{}",
  ].map((sent) => ({ method: "PUT", path: "/items/7", sent })),
  { method: "POST", path: "/auth/login", sent: '{"user":"admin","password":"secret"}' },
  { method: "POST", path: "/auth/login", sent: '{"user":"admin"}' },
  { method: "POST", path: "/names", sent: '{"id":"a","ID":"b","first-name":"x","class":5}' },
  { method: "POST", path: "/names", sent: '{"id":"a"}' },
  { method: "POST", path: "/names", sent: "{}" },
  { method: "POST", path: "/echo", sent: '{"name":5,"list":[null]}' },
  { method: "POST", path: "/echo", sent: "[]" },
  // One body can be anything, so every broken body still gets the empty answer.
  { method: "POST", path: "/items", sent: "{ broken" },
  { method: "POST", path: "/echo", sent: "{ broken" },
  { method: "GET", path: "/items" },
  // Bodies that do not fit: `accepted-differences.ts` holds both answers.
  { method: "POST", path: "/items", sent: '{"name":"Ink","price":"3"}' },
  { method: "POST", path: "/items", sent: '{"name":"Ink","price":3,"note":7}' },
  { method: "POST", path: "/items", sent: "[]" },
  { method: "POST", path: "/items", sent: "" },
  { method: "POST", path: "/items" },
  { method: "POST", path: "/items", sent: pen, headers: { "content-type": "text/plain" } },
  { method: "POST", path: "/items", sent: '{"NAME":"Ink"}' },
  { method: "PATCH", path: "/items/99", sent: '{"price":"3"}' },
  { method: "PUT", path: "/items/7", sent: '{"owner":"me","name":"Ink","price":null}' },
  { method: "PATCH", path: "/items/1", sent: '{"name":null}' },
  { method: "PUT", path: "/items/7", sent: '{"owner":"you","price":true}' },
];
