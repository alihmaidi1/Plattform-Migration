import type ts from "typescript";
import type { FoundMiddleware } from "./read-app-use.js";
import type { FoundRoute } from "./read-route.js";

/** Such middleware cannot run for every request at the start: it would answer for that route too. */
export function standsBelowRoute(
  { call }: Pick<FoundMiddleware, "call">,
  routes: readonly FoundRoute[],
): boolean {
  return routes.some((route) => standsBefore(route.call, call));
}

/** Both calls stand at the top level of the file that creates the app. */
export function standsBefore(one: ts.Node, other: ts.Node): boolean {
  return one.getStart() < other.getStart();
}
