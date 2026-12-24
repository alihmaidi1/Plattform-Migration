import type { FunctionCall, Step } from "./behavior.js";
import type { RouteModel } from "./route.js";
import type { SourceLocation } from "./source-location.js";

/** Functions that the project asks about many requests, and not only about those of one route. */
export interface MiddlewareModel {
  /** The path, with everything below it. `/` stands for every request. */
  path: string;
  /** The functions, in their order. Each one answers a request or lets it go on. */
  calls: FunctionCall[];
  /**
   * When they run: before the body is read, after that and before every route, or for requests that
   * no route answers. Every list of these is in the order of the source code.
   */
  runs: "before-body" | "before-routes" | "without-route";
  source: SourceLocation;
  /** The lines of the comments directly above the call. */
  comments: string[];
  /** The comments inside the call or behind it, which are not copied. */
  lostComments: SourceLocation[];
}

/** The steps of everything that answers requests, with those that ask the middleware. */
export function collectSteps(
  routes: readonly RouteModel[],
  middleware: readonly MiddlewareModel[],
): Step[] {
  return [
    ...middleware.flatMap(({ calls }) => buildAskSteps(calls)),
    ...routes.flatMap((route) => route.steps),
  ];
}

/** The steps that ask functions in their order, before anything else happens. */
export function buildAskSteps(calls: readonly FunctionCall[]): Step[] {
  // No name in the source code has a star, so these never meet a constant called `answer`.
  return calls.map((call, index) => ({
    kind: "ask",
    name: `*answer#${String(index + 1)}`,
    call,
  }));
}
