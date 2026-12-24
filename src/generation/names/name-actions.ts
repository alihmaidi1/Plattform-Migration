import { isParameter, type RouteModel } from "../../models/index.js";
import { findFreeName } from "./find-free-name.js";
import { nameMethod } from "./name-method.js";
import { splitResource } from "./split-resource.js";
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
    const action = findFreeName(buildActionName(route), (name) => taken.has(name));
    taken.add(action);
    return { route, action };
  });
}

/** The method name, such as `GetTop` for GET `/api/v1/students/top`. */
function buildActionName({ method, path }: RouteModel): string {
  return nameMethod(method) + splitResource(path).rest.map(nameSegment).join("");
}

/** `ById` for the parameter `{id}`. */
function nameSegment(segment: string): string {
  return isParameter(segment) ? `By${toName(segment)}` : toName(segment);
}
