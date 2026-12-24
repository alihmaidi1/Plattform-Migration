import type { HttpMethod } from "./http-method.js";
import type { SourceLocation } from "./source-location.js";

export type JsonValue =
  null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

export interface RouteModel {
  method: HttpMethod;
  path: string;
  response: { status: number; body: JsonValue };
  source: SourceLocation;
  /** The lines of the comments directly above the route. */
  comments: string[];
  /** The comments inside the route or behind it, which are not copied. */
  lostComments: SourceLocation[];
}
