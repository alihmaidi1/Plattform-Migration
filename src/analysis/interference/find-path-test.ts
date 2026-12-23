import ts from "typescript";
import type { AppCall } from "../express/index.js";
import { normalizePath, readPath } from "../routes/index.js";

export type PathTest = (path: string) => boolean;

/** Tells which paths a call on the app may affect. Nothing for a call that affects no GET route. */
export function findPathTest({ method, call }: AppCall): PathTest | undefined {
  const [first] = call.arguments;
  switch (method) {
    case "use":
      return first && isStaticPath(first) ? folderTest(first.text) : patternTest(first);
    case "all":
    case "get":
    case "route":
      return first && isStaticPath(first) ? samePathTest(first.text) : patternTest(first);
    default:
      return;
  }
}

function isStaticPath(node: ts.Expression): node is ts.StringLiteralLike {
  return readPath(node).ok;
}

/** `/users/:id` may match every path under `/users`. Anything but a string may match every path. */
function patternTest(node: ts.Expression | undefined): PathTest {
  if (!node || !ts.isStringLiteralLike(node)) return () => true;
  const plainStart = /^[\w.~/-]*/.exec(node.text)?.[0] ?? "";
  // The last part may be optional: in Express 4, `/users/:id?` also matches `/users`.
  return folderTest(plainStart.replace(/\/[^/]*$/, ""));
}

function samePathTest(expected: string): PathTest {
  return (path) => normalizePath(path) === normalizePath(expected);
}

function folderTest(folder: string): PathTest {
  const start = normalizePath(folder);
  return (path) => normalizePath(path) === start || path.toLowerCase().startsWith(`${start}/`);
}
