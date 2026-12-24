/** An Express app that answers with values of the path and the query, and decides with them. */
export const requestValuesApp = `import express from "express";
const app = express();
app.get("/students/top", (req, res) => { res.json("top"); });
app.get("/students/:id", (req, res) => {
  const { id } = req.params;
  if (id === "1") return res.json({ id, name: "Sara" });
  if (id === " ") {
    return res.status(400).json({ error: "blank" });
  } else if (id === "2" || id === "3") {
    res.status(202).json([id, [id], { id }]);
    return;
  }
  res.status(404).json({ error: \`No {student} "\${id}" \\\\ here\`, next: null });
});
app.put("/students/:studentId/courses/:course_id", (req, res) => {
  res.json({ a: req.params.studentId, b: req.params["course_id"], same: [req.params.studentId] });
});
app.get("/search", (req, res) => {
  const q = req.query.q as string | undefined;
  const size = req.query["page-size"];
  if (!q && size === undefined) return res.status(400).json({ error: "q is required" });
  if (typeof req.query.q !== "string") return res.status(422).json({ q, size, all: [q, size, null], no: null });
  if (!(q !== "all" && size)) return res.json({ q, text: \`\${q}/\${size}\` });
  res.json({ size: { size }, text: \`\${size}\` });
});
app.get("/only", (req, res) => res.json({ a: req.query.a, A: req.query.A }));
app.get("/list", (req, res) => { if (req.query.a) { if (req.query.b === req.query.a) return res.json("same"); } else return res.json("no a"); res.json("other"); });
app.get("/equal/:id", (req, res) => { if (req.params.id === req.query.id) res.json(true); else res.json(false); });
app.get("/names/:action/:class/:Ok/:ID/:_x", (req, res) => {
  res.json({ action: req.params.action, class: req.params.class, Ok: req.params.Ok, ID: req.params.ID, x: req.params._x, q: [req.query.id, req.query.var, req.query["a b"], req.query["1"], req.query["قيمة"], req.query.request] });
});
app.get("/:page", (req, res) => { res.json({ page: req.params.page }); });
app.post("/:any/:thing", (req, res) => { res.json({ any: req.params.any }); });
app.get("/api/v1/:id", (req, res) => { res.json(req.params.id); });
app.get("/empty/:id", (req, res) => { if (req.params.id === "x") {} else if (!req.params.id) return res.json(0); res.json(1); });
app.get("/typed/:id", (req, res) => { if (typeof req.params.id === "string") return res.json("text"); res.json("other"); });
app.listen(Number(process.env.PORT));
`;

const searches = [
  "",
  "?q",
  "?q=",
  "?q=a",
  "?q=a&q=b",
  "?Q=a",
  "?page-size=5",
  "?q=all&page-size=5",
];
const more = [
  "?q=x&page-size=5",
  "?q=x&page-size=",
  "?q=x&page-size=1&page-size=2",
  "?q=a+b%20%D9%85&&",
];

export const requestValues: { method: string; path: string }[] = [
  ...[
    "1",
    "1/",
    "2",
    "3",
    "top",
    "TOP",
    "4",
    "%20",
    "a+b",
    "%D9%85",
    "%22%7B%7D",
    "a%5Cb",
    "",
    "1/2",
  ].map((id) => ({ method: "GET", path: `/students/${id}` })),
  ...[...searches, ...more].map((query) => ({ method: "GET", path: `/search${query}` })),
  ...["?a=1", "?A=1", "?a=1&A=2&a=3", ""].map((query) => ({
    method: "GET",
    path: `/only${query}`,
  })),
  ...["", "?a=1", "?a=1&b=1", "?a=1&a=1&b=1&b=1", "?a="].map((query) => ({
    method: "GET",
    path: `/list${query}`,
  })),
  ...["", "?id=7", "?id=8", "?id=7&id=7"].map((query) => ({
    method: "GET",
    path: `/equal/7${query}`,
  })),
  { method: "PUT", path: "/students/5/courses/math" },
  {
    method: "GET",
    path: "/names/a/b/c/d/e?id=1&var=2&a%20b=3&1=4&%D9%82%D9%8A%D9%85%D8%A9=5&request=6",
  },
  { method: "GET", path: "/names/a/b/c/d/e" },
  { method: "GET", path: "/anything" },
  { method: "DELETE", path: "/anything" },
  { method: "POST", path: "/students/1" },
  { method: "GET", path: "/api/v1/9" },
  { method: "GET", path: "/empty/x" },
  { method: "GET", path: "/typed/x" },
];
