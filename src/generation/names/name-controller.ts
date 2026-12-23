import { splitPath } from "./split-path.js";
import { startWithLetter, toName } from "./to-name.js";

/** The class name, such as `StudentsController` for `/api/v1/students/top`. */
export function nameController(path: string): string {
  const [resource] = splitPath(path);
  if (resource === undefined) return "HomeController";
  return `${startWithLetter(toName(resource), "Route")}Controller`;
}
