import { gzipSync } from "node:zlib";
import type { Request } from "./servers.js";

/** An Express app that reads JSON bodies, and checks them in a file of its own. */
export const bodyFiles: Record<string, string> = {
  "app.ts": `import express from "express";
import { checkStudent, describe, getName, isFive, levelOf, ageOf, sizeOf } from "./validation.ts";
const app = express();
app.use(express.json());
app.post("/students", (req, res) => {
  const { name, email: address } = req.body;
  if (!name) return res.status(400).json({ error: "name is required" });
  res.status(201).json({ name, address });
});
app.put("/students/:id", (req, res) => {
  const { id } = req.params;
  if (id === "0") return res.status(404).json({ error: "Not found" });
  const student = { id, name: req.body.name, age: req.body["age"] };
  const isAdult = req.body.age === 18 || req.body.adult === true;
  if (id === "1") return res.json({ student, isAdult });
  res.json([student, id]);
});
app.post("/checked", (req, res) => {
  const error = checkStudent(req.body);
  if (error) return res.status(422).json({ error });
  res.json(describe(req.body, req.body.name));
});
app.post("/types", (req, res) => {
  const body = req.body;
  const { value, other } = body;
  res.json({
    text: typeof value === "string", number: typeof value === "number",
    boolean: typeof value === "boolean", none: typeof value === "undefined",
    missing: value === undefined, empty: value === null, same: value === other,
    zero: value === 0, minus: value === -1.5, yes: value === true, a: value === "a",
    written: \`\${value}/\${other}\`, value: [value === "", { value }],
  });
});
app.post("/truth", (req, res) => { if (req.body.value) res.json(true); else res.json(false); });
app.post("/deep", (req, res) => { res.json({ body: req.body, city: req.body.address.city, zip: req.body.address?.zip, size: req.body.length }); });
app.post("/optional", (req, res) => {
  if (!req.body) return res.json("no body");
  const name = req.body?.name;
  res.json({ name, first: getName(req.body), literal: getName(req.body.other) });
});
app.post("/safe", (req, res) => { const name = req.body?.name; res.json({ name, body: req.body }); });
app.post("/plain", (req, res) => { res.json("plain"); });
app.post("/numbers/:id", (req, res) => {
  const level = levelOf(req.params.id);
  res.json({
    age: ageOf(req.body), isDefault: ageOf(req.body) === 18, isNumber: typeof ageOf(req.body) === "number",
    level, isFive: level === 5, isLevel: typeof level === "number",
    isAnswer: typeof isFive(req.body.age) === "boolean", sizes: [sizeOf(req.body.tags), sizeOf(req.query.q)],
  });
});
app.post("/five/:id", (req, res) => { const { id } = req.params; res.json([isFive("a"), isFive(id), isFive(req.body.value)] ); });
app.get("/students", (req, res) => { res.json([req.query.q === "a", { q: req.query.q }]); });
app.listen(Number(process.env.PORT));
`,
  "validation.ts": `export function checkStudent(body: any) {
  const { name, age } = body;
  if (typeof name !== "string" || name === "") return "name must be a text";
  if (age !== undefined && typeof age !== "number") return \`age is wrong: \${age}\`;
  if (age === null) return "never";
  return null;
}
export const describe = (body: any, name: any) => ({ name, age: body.age, tags: body.tags, text: \`\${name} (\${body.age})\` });
export const levelOf = (id: string) => { if (id === "1") return 5; return 0.5; };
export const ageOf = (body: any) => { if (body.age) return body.age; return 18; };
export const sizeOf = (value: any) => value?.length;
export const isFive = (value: any) => value === 5 || typeof value === "boolean" || value === null;
export const getName = (value: any) => value?.name;
`,
};

const bodies = [
  "{}",
  "[]",
  '{"name":"Sara"}',
  '{"name":"Sara","email":"s@x.y","age":18}',
  '{"name":"","age":0}',
  '{"name":null,"age":null,"email":null}',
  '{"name":5,"age":"18","email":{"b":[1,null,true],"a":{}}}',
  '{"name":["a",["b",null]],"age":-1.50,"adult":true}',
  '{"Name":"Sara","name ":1}',
  '{"name":"Sara","age":18,"tags":["x",{"y":1}]}',
  '{"name":"a","name":"b"}',
  '{"name":"\\ud83d\\ude00 é <b> \\u0000 \\\\ud800"}',
  '{"name":0}',
  '{"name":false}',
];
const values = [
  "null",
  "0",
  "-0",
  "0.0",
  "-1.5",
  "1.0",
  "1e2",
  "1e21",
  "1e-7",
  "0.000001",
  "123456789012345678901234567890",
  "12345678901234567890",
  "1e400",
  "true",
  "false",
  '""',
  '"a"',
  '"0"',
  "[]",
  "{}",
  '[1,"b",null,[2,3],{"c":1},false]',
];
const broken = [
  "{ broken",
  '{"name":"a",}',
  "/* a */ {}",
  '{"a":"\n"}',
  "  ",
  "5",
  '"text"',
  "null",
  "{} {}",
  "{'a':1}",
  "",
  ' \n{"name":"spaces"}',
  '\ufeff{"name":"mark"}',
];
const odd = [
  '{"b":1,"2":"two","10":"ten","1":"one","01":"zero","a":{"9":1,"z":2,"8":3},"address":{"city":1}}',
  '{"__proto__":{"city":1},"address":{"zip":null},"length":3}',
  '{"address":null}',
  '{"address":"text"}',
  '{"address":{}}',
  '{"address":[{"city":1}]}',
  "[1,2]",
  `{"address":{},"deep":${"[".repeat(400)}${"]".repeat(400)}}`,
];

const json = { "content-type": "application/json" };
const student = '{"name":"Sara"}';

export const bodyRequests: Request[] = [
  ...bodies.flatMap((sent) => [
    { method: "POST", path: "/students", sent },
    { method: "PUT", path: "/students/1", sent },
    { method: "PUT", path: "/students/2", sent },
    { method: "POST", path: "/checked", sent },
    { method: "POST", path: "/optional", sent },
  ]),
  ...values.flatMap((value) => [
    { method: "POST", path: "/types", sent: `{"value":${value}}` },
    { method: "POST", path: "/types", sent: `{"value":${value},"other":${value}}` },
    { method: "POST", path: "/truth", sent: `{"value":${value}}` },
    { method: "POST", path: "/five/5", sent: `{"value":${value}}` },
  ]),
  { method: "POST", path: "/types", sent: "{}" },
  { method: "POST", path: "/five/5", sent: '{"value":5}' },
  { method: "POST", path: "/types", sent: '{"other":null}' },
  // Express answers these itself, also where no route reads the body or none exists.
  ...["/students", "/plain", "/unknown"].flatMap((path) =>
    broken.map((sent) => ({ method: "POST", path, sent })),
  ),
  ...odd.map((sent) => ({ method: "POST", path: "/deep", sent })),
  ...["/students", "/checked", "/optional", "/safe", "/plain", "/deep"].flatMap((path) => [
    { method: "POST", path },
    { method: "POST", path, sent: student, headers: { "content-type": "text/plain" } },
  ]),
  { method: "PUT", path: "/students/0" },
  { method: "POST", path: "/numbers/1?q=x&q=y", sent: '{"tags":[],"other":18}' },
  { method: "POST", path: "/numbers/2?q=abc", sent: '{"age":7,"tags":"ab","other":7}' },
  { method: "POST", path: "/numbers/2", sent: '{"age":"18"}' },
  { method: "PUT", path: "/students/1" },
  { method: "GET", path: "/students?q=a" },
  ...[
    { "content-type": "Application/JSON; charset=UTF-8" },
    { "content-type": 'application/json; charset="utf-8"' },
    { "content-type": "application/json; charset=latin1" },
    { "content-type": "application/json; charset=utf-99" },
    { "content-type": "application/vnd.api+json" },
    { "content-type": "application/json5" },
    { "content-type": "application/json;" },
    { "content-type": "application/json; charset" },
    { ...json, "content-encoding": "identity" },
    { ...json, "content-encoding": "gzip" },
    { ...json, "content-encoding": "zip" },
  ].map((headers) => ({ method: "POST", path: "/safe", sent: student, headers })),
  {
    method: "POST",
    path: "/safe",
    sent: gzipSync(student),
    headers: { ...json, "content-encoding": "gzip" },
  },
  {
    method: "POST",
    path: "/safe",
    sent: Buffer.from(student, "utf16le"),
    headers: { "content-type": "application/json; charset=utf-16le" },
  },
  {
    method: "POST",
    path: "/safe",
    sent: gzipSync(student).subarray(0, 20),
    headers: { ...json, "content-encoding": "gzip" },
  },
  {
    method: "POST",
    path: "/safe",
    sent: Buffer.concat([Buffer.from('{"name":"'), Buffer.from([0xff, 0xc3]), Buffer.from('"}')]),
  },
  ...[102_400, 102_401].map((size) => ({
    method: "POST",
    path: "/safe",
    sent: `{"name":"${"a".repeat(size - 11)}"}`,
  })),
];
