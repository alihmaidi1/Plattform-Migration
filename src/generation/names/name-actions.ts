import type { RouteModel } from "../../models/index.js";
import { splitPath } from "./split-path.js";
import { toName } from "./to-name.js";

/** Every C# object already has methods with these names. */
const TAKEN_BY_OBJECT = ["GetType", "GetHashCode"];

/** Gives each route of a controller its own method name, such as `Get` and `Get2`. */
export function nameActions(
  controller: string,
  routes: readonly RouteModel[],
): { route: RouteModel; action: string }[] {
  // C# does not allow a method with the name of its class.
  const taken = new Set([...TAKEN_BY_OBJECT, controller]);
  return routes.map((route) => {
    const action = findFreeName(buildActionName(route.path), taken);
    taken.add(action);
    return { route, action };
  });
}

/** The method name, such as `GetTop` for `/api/v1/students/top`. */
function buildActionName(path: string): string {
  return `Get${splitPath(path).slice(1).map(toName).join("")}`;
}

function findFreeName(name: string, taken: ReadonlySet<string>): string {
  let free = name;
  for (let number = 2; taken.has(free); number += 1) free = `${name}${String(number)}`;
  return free;
}
