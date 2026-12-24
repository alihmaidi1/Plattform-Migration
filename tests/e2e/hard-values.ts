/** An Express app whose routes are all supported, and easy to convert wrongly. */
const bodies = [
  `null`,
  `"text"`,
  `""`,
  `true`,
  `-0`,
  `[]`,
  `{}`,
  `[null, [], {}, [1, [2]], { a: [{ b: null }] }]`,
  `[2147483647, 2147483648, -2147483648, -2147483649, 9007199254740991, 0.1, 1e21, 5e-324, 1.7976931348623157e308]`,
  `{ Message: 1, message: 2, MESSAGE: null }`,
  `{ class: 1, record: 2, var: 3, value: 4, await: 5, _: 6, __arglist: 7, field: 8 }`,
  `{ Equals: 1, GetHashCode: 2, GetType: 3, ToString: 4, MemberwiseClone: 5, Finalize: 6 }`,
  `{ "retry-after": null, "": 1, "$id": 2, "$type": "x", "a b": 3, "\\n": 4, "قيمة": 5 }`,
  `{ "10": "b", "9": "a" }`,
  `"quotes \\" ' backslash \\\\ tab \\t nul \\0 bell \\x07 del \\x7f lines \\r\\n \\u0085 \\u2028 \\u2029 end"`,
  `"مرحبا 😀 <b>&</b> $& $' {{action}} {0} \\\\u0041 \\ufeff \\ufffe"`,
  `{ names: ["${"a".repeat(40)}", "${"b".repeat(40)}", null], "a b": [${"123456789, ".repeat(9)}1] }`,
  "[".repeat(31) + "]".repeat(31),
];
const statuses = [201, 299, 300, 400, 404, 418, 500, 599];
const callNames = ["get", "post", "put", "patch", "delete"];
const paths = [
  "/",
  "/home",
  "/api",
  "/api/v1",
  "/api/v1/students/top-10",
  "/students",
  "/2fa",
  "/-",
  "/a/type",
  "/a/hash-code",
  "/foo-bar",
  "/foobar",
  "/Mixed/Case/",
  "/get/controller",
  "/post/controller",
  "/api-controller",
  "/controller-base",
  "/file.name_x~y.json",
];

export const hardValuesApp = [
  `import express from "express";`,
  `const app = express();`,
  // Comments that would end early or mean something in C#.
  `/** */// text\n//\n/// <summary> & \\u000a #region\n/* one\n\t* two {{path}} \u2028 */`,
  `app.get("/comments", (_q, r) => { r.json(1); }); // behind`,
  ...bodies.map(
    (body, index) => `app.get("/body/${String(index)}", (_q, r) => { r.json(${body}); });`,
  ),
  ...statuses.map(
    (status) =>
      `app.get("/status/${String(status)}", (_q, r) => { r.status(${String(status)}).json({ a: 1 }); });\n` +
      `app.get("/status/${String(status)}/null", (_q, r) => { r.status(${String(status)}).json(null); });`,
  ),
  ...callNames.map(
    (name) =>
      `app.${name}("/methods", (_q, r) => { r.status(202).json("${name}"); });\n` +
      `app.${name}("/methods/${name}", (_q, r) => { r.status(405).json(null); });`,
  ),
  ...paths.map((path) => `app.get("${path}", (_q, r) => { r.json("${path}"); });`),
  `app.listen(Number(process.env.PORT));`,
].join("\n");
