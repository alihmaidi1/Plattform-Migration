import { HTTP_METHODS, type HttpMethod } from "../../models/index.js";

/** The HTTP method that a call such as `app.post(...)` answers, when its routes are converted. */
export function findHttpMethod(callName: string): HttpMethod | undefined {
  return HTTP_METHODS.find((method) => method.toLowerCase() === callName);
}
