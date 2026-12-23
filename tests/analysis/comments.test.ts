import { describe, expect, it } from "vitest";
import { analyzeApp } from "./analyze-source.js";

const ROUTE = `app.get("/a", (req, res) => res.json(1));`;

/** What happens to the comments of the only route. The first line of the code is line 3. */
function readComments(code: string) {
  const { routes, diagnostics } = analyzeApp(code);
  expect(diagnostics).toEqual([]);
  expect(routes).toHaveLength(1);
  return routes.map(({ comments, lostComments }) => ({
    copied: comments,
    lost: lostComments.map(({ line }) => line),
  }))[0];
}

describe("comments above a route", () => {
  it.each<[string, string, string[]]>([
    ["a line", `// one\n${ROUTE}`, ["one"]],
    ["several lines", `// one\n//two\n//\n///  three\n${ROUTE}`, ["one", "two", "", " three"]],
    ["a block", `/* one */\n${ROUTE}`, ["one"]],
    ["a block on the same line", `/* one */ ${ROUTE}`, ["one"]],
    [
      "documentation",
      `/**\n * one\n *   - two\n *\n * @see {@link https://a.b}\n */\n${ROUTE}`,
      ["one", "  - two", "", "@see {@link https://a.b}"],
    ],
    ["a block without stars", `/*\n  one\r\n  two\n*/\n${ROUTE}`, ["one", "two"]],
    ["an empty block", `/** */\n${ROUTE}`, []],
    ["only the part without an empty line", `// far\n\n// near\n${ROUTE}`, ["near"]],
    ["nothing after an empty line", `// far\n  \n${ROUTE}`, []],
    ["nothing for tools", `// @ts-ignore\n// eslint-disable-next-line a\n${ROUTE}`, []],
    ["not the end of the line before", `app.listen(1); // port\n${ROUTE}`, []],
  ])("copies %s", (_name, code, copied) => {
    expect(readComments(code)).toEqual({ copied, lost: [] });
  });
});

describe("other comments of a route", () => {
  it.each<[string, string, number[]]>([
    ["in the handler", `app.get("/a", (req, res) => {\n// one\nres.json(1);\n// two\n});`, [4, 6]],
    [
      "in the JSON",
      `app.get("/a", (req, res) => res.json({\na: 1, // one\n/* two */ b: [] }));`,
      [4, 5],
    ],
    ["in an empty list", `app.get("/a", (req, res) => res.json([ /* one */ ]));`, [3]],
    ["between arguments", `app.get(/* one */ "/a", /* two */ (req, res) => res.json(1));`, [3, 3]],
    ["behind the route", `${ROUTE} // one\n// next`, [3]],
    ["before the semicolon", `app.get("/a", (req, res) => res.json(1)) /* one */;`, [3]],
    ["not for tools", `app.get("/a", (req, res) => {\n// prettier-ignore\nres.json(1); });`, []],
    ["not in a string", `app.get("/a", (req, res) => res.json("http://a /* b */"));`, []],
  ])("finds them %s", (_name, code, lost) => {
    expect(readComments(code)).toEqual({ copied: [], lost });
  });
});

it("leaves out the comments of other calls in a chain", () => {
  const chain = `app.get("/a", (req, res) => { /* one */ res.json(1); }) // two
    .get("/b", (req, res) => { /* three */ stop(); }); // four`;
  const [route] = analyzeApp(chain).routes;
  expect(route?.lostComments.map(({ line }) => line)).toEqual([3, 3]);
});
