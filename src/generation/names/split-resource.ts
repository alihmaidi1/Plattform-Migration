import { isParameter } from "../../models/index.js";

/**
 * Splits a path into the resource, which names the controller, and the segments after it. A
 * leading `api` and version do not count: `/api/v1/students/{id}` gives `students` and `{id}`.
 */
export function splitResource(path: string): { resource: string | undefined; rest: string[] } {
  const segments = path.split("/").filter((segment) => segment !== "");
  const found = segments.findIndex((segment) => !/^(?:api|v\d+)$/i.test(segment));
  if (found === -1) return { resource: segments.at(-1), rest: [] };
  // A parameter names no resource, so /api/{id} belongs to `api`, and /{id} to nothing.
  const resource = isParameter(segments[found] ?? "") ? found - 1 : found;
  return { resource: segments[resource], rest: segments.slice(resource + 1) };
}
