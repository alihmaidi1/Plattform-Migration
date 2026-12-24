import ts from "typescript";
import {
  findParameterNames,
  mayBeInFolder,
  type RouteModel,
  sharesRequests,
} from "../../models/index.js";
import type { AppCall } from "../express/index.js";
import { findHttpMethod, readPath } from "../routes/index.js";

type PathTest = (path: string) => boolean;

/** Tells which routes some code may affect. */
export type RouteTest = (route: Pick<RouteModel, "method" | "path">) => boolean;

/** Tells which routes a call on the app may affect. Nothing for a call that affects none. */
export function findRouteTest({ method: callName, call }: AppCall): RouteTest | undefined {
  const [first] = call.arguments;
  if (callName === "use") {
    const matches = findPathTest(first, mayBeInFolder);
    return ({ path }) => matches(path);
  }
  if (callName === "param") return findParameterTest(first);
  // In Express 4, `app.del` is another name for `app.delete`.
  const method = callName === "del" ? "DELETE" : findHttpMethod(callName);
  if (!method && callName !== "all" && callName !== "route") return;
  const matches = findPathTest(first, sharesRequests);
  // A route answers only its own method. `all` and `route` may answer every method.
  return (route) => (!method || route.method === method) && matches(route.path);
}

/** `app.param("id", check)` runs before every route with `:id`. */
function findParameterTest(name: ts.Expression | undefined): RouteTest {
  if (!name || !ts.isStringLiteralLike(name)) {
    return ({ path }) => findParameterNames(path).length > 0;
  }
  return ({ path }) => findParameterNames(path).includes(name.text);
}

/** Compares with the path in the code when it can be read, and with a wider one otherwise. */
function findPathTest(
  node: ts.Expression | undefined,
  matches: (path: string, expected: string) => boolean,
): PathTest {
  const expected = node && readPath(node);
  return expected?.ok ? (path) => matches(path, expected.value) : patternTest(node);
}

/** `/users/:id?` may match every path under `/users`. Anything but a string may match every path. */
function patternTest(node: ts.Expression | undefined): PathTest {
  if (!node || !ts.isStringLiteralLike(node)) return () => true;
  const plainStart = /^[\w.~/-]*/.exec(node.text)?.[0] ?? "";
  // The last part may be optional: in Express 4, `/users/:id?` also matches `/users`.
  const folder = plainStart.replace(/\/[^/]*$/, "");
  return (path) => mayBeInFolder(path, folder);
}
