import type { Step } from "./behavior.js";
import type { HttpMethod } from "./http-method.js";
import type { SourceLocation } from "./source-location.js";

export interface RouteModel {
  method: HttpMethod;
  /** A parameter stands in braces, as in `/students/{id}`. */
  path: string;
  steps: Step[];
  source: SourceLocation;
  /** The lines of the comments directly above the route. */
  comments: string[];
  /** The comments inside the route or behind it, which are not copied. */
  lostComments: SourceLocation[];
}
