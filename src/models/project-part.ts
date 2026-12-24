import type { SourceLocation } from "./source-location.js";

/** One piece of the source project that has a result in the inventory. Types have none. */
export interface ProjectPart {
  /**
   * `start-up` is code that runs when the project starts, and `app-call` is the part of it that adds a
   * route, middleware or a setting. `file` is a whole file.
   */
  kind: "file" | "function" | "class" | "value" | "start-up" | "app-call";
  /** For `start-up` and `app-call`, the first line of the code. */
  name: string;
  source: SourceLocation;
  lastLine: number;
  /** `built-in` for what every generated project does itself, such as listening for requests. */
  use: "used" | "unused" | "built-in";
}
