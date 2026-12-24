import ts from "typescript";
import type { RouteModel } from "../../models/index.js";
import type { AppCall } from "../express/index.js";
import { findHttpMethod, normalizePath, readPath } from "../routes/index.js";

type PathTest = (path: string) => boolean;

/** Tells which routes some code may affect. */
export type RouteTest = (route: Pick<RouteModel, "method" | "path">) => boolean;

/** Tells which routes a call on the app may affect. Nothing for a call that affects none. */
export function findRouteTest({ method: callName, call }: AppCall): RouteTest | undefined {
  const [first] = call.arguments;
  if (callName === "use") {
    const matches = first && isStaticPath(first) ? folderTest(first.text) : patternTest(first);
    return ({ path }) => matches(path);
  }
  // In Express 4, `app.del` is another name for `app.delete`.
  const method = callName === "del" ? "DELETE" : findHttpMethod(callName);
  if (!method && callName !== "all" && callName !== "route") return;
  const matches = first && isStaticPath(first) ? samePathTest(first.text) : patternTest(first);
  // A route answers only its own method. `all` and `route` may answer every method.
  return (route) => (!method || route.method === method) && matches(route.path);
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
