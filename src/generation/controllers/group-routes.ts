import type { RouteModel } from "../../models/index.js";
import { nameController } from "../names/index.js";

export interface ControllerGroup {
  name: string;
  routes: readonly RouteModel[];
}

/** Puts routes with the same controller name together, in the order of the routes. */
export function groupRoutes(routes: readonly RouteModel[]): ControllerGroup[] {
  // Windows cannot hold two files whose names differ only in case, so the first spelling wins.
  const groups = Map.groupBy(routes, ({ path }) => nameController(path).toLowerCase());
  return [...groups.values()].flatMap((group) =>
    group[0] ? [{ name: nameController(group[0].path), routes: group }] : [],
  );
}
