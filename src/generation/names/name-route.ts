import { startWithLetter, toName } from "./to-name.js";

/** The class name, such as `StudentsController` for `/api/v1/students/top`. */
export function nameController(path: string): string {
  const [resource] = splitPath(path);
  if (resource === undefined) return "HomeController";
  return `${startWithLetter(toName(resource), "Route")}Controller`;
}

/** The method name, such as `GetTop` for `/api/v1/students/top`. */
export function nameAction(path: string): string {
  return `Get${splitPath(path).slice(1).map(toName).join("")}`;
}

/** The segments from the resource on, without a leading `api` and version. */
function splitPath(path: string): string[] {
  const segments = path.split("/").filter((segment) => segment !== "");
  const resource = segments.findIndex((segment) => !/^(?:api|v\d+)$/i.test(segment));
  return resource === -1 ? segments.slice(-1) : segments.slice(resource);
}
