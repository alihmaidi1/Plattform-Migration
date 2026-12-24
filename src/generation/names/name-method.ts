import type { HttpMethod } from "../../models/index.js";

/** The word that C# uses for an HTTP method, such as `Post` in `[HttpPost]`. */
export function nameMethod(method: HttpMethod): string {
  return method.charAt(0) + method.slice(1).toLowerCase();
}
