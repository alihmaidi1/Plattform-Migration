import { isParameter, type RouteModel } from "../../models/index.js";
import { findFreeName } from "./find-free-name.js";
import { findSingular } from "./find-singular.js";
import { nameMethod } from "./name-method.js";
import { splitResource } from "./split-resource.js";
import { startWithLetter, toName } from "./to-name.js";

const CLASS_END = "Dto";

/**
 * The class for a request body, such as `CreateStudentDto` for POST `/students` and `LoginDto` for
 * POST `/auth/login`. The names in `taken` are in lower case.
 */
export function nameBodyClass(
  routes: readonly Pick<RouteModel, "method" | "path">[],
  taken: ReadonlySet<string>,
): string {
  const [first] = routes;
  const { resource = "home", rest } = splitResource(first?.path ?? "/");
  const noun = [resource, ...rest].findLast((segment) => !isParameter(segment)) ?? resource;
  const verbs = new Set(routes.map(({ method }) => findVerb(method, noun)));
  const [verb = "", second] = verbs;
  const name = `${second === undefined ? verb : ""}${toName(findSingular(noun) ?? noun)}`;
  return findFreeName(`${startWithLetter(name, "Body")}${CLASS_END}`, (free) =>
    taken.has(free.toLowerCase()),
  );
}

function findVerb(method: RouteModel["method"], noun: string): string {
  if (method === "PUT") return "Update";
  if (method !== "POST") return nameMethod(method);
  // Only a POST to several things, such as /students, makes a new one. One to /login does not.
  return findSingular(noun) === undefined ? "" : "Create";
}
