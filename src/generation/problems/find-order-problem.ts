import {
  type Diagnostic,
  isParameter,
  type RouteModel,
  sharesRequests,
  splitPath,
} from "../../models/index.js";
import { reportRouteBehindLostRoute, reportRouteOrder } from "./target-problems.js";

/**
 * Express asks the routes in their order, and ASP.NET Core takes the most specific one. Finds an
 * earlier route that answers some requests in Express, but not in ASP.NET Core.
 */
export function findOrderProblem(
  route: RouteModel,
  earlier: { routes: readonly RouteModel[]; lostRoutes: readonly RouteModel[] },
): Diagnostic | undefined {
  const isRival = ({ method, path }: RouteModel) =>
    method === route.method && sharesRequests(path, route.path);
  const lostRoute = earlier.lostRoutes.find(isRival);
  if (lostRoute) return reportRouteBehindLostRoute(route, lostRoute);
  const rival = earlier.routes.find(
    (other) => isRival(other) && isMoreSpecific(route.path, other.path),
  );
  return rival && reportRouteOrder(route, rival);
}

/** The first segment that is a parameter in only one of the two paths decides. */
function isMoreSpecific(path: string, other: string): boolean {
  const otherSegments = splitPath(other);
  const kinds = splitPath(path).map(isParameter);
  const difference = kinds.findIndex(
    (kind, index) => kind !== isParameter(otherSegments[index] ?? ""),
  );
  return kinds[difference] === false;
}
