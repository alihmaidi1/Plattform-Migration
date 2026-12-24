import type { Step } from "./behavior.js";
import type { HttpMethod } from "./http-method.js";
import type { SourceLocation } from "./source-location.js";

export interface RouteModel {
  method: HttpMethod;
  /** A parameter stands in braces, as in `/students/{id}`. */
  path: string;
  steps: Step[];
  source: SourceLocation;
  /** Where the function of the route stands, when it is not written in the route itself. */
  handler?: SourceLocation;
  /** The lines of the comments directly above the route, and above its function. */
  comments: string[];
  /** The comments inside the route and its function, or behind them, which are not copied. */
  lostComments: SourceLocation[];
}
