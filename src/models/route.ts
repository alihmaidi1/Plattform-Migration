import type { SourceLocation } from "./source-location.js";

export type JsonValue =
  null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

export interface RouteModel {
  method: "GET";
  path: string;
  response: { status: number; body: JsonValue };
  source: SourceLocation;
}
