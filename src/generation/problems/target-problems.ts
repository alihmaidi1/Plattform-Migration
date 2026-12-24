import type { Diagnostic, MiddlewareModel, RouteModel } from "../../models/index.js";

/** A route or a middleware, where the message points to. */
type Place = Pick<RouteModel, "source">;

export function reportTildePath(route: RouteModel): Diagnostic {
  return diagnosticFor(
    route,
    'ASP.NET Core does not start with a route path that begins with "/~".',
  );
}

export function reportBrokenText(route: Place): Diagnostic {
  return diagnosticFor(
    route,
    "The response has text with half of a surrogate pair, which ASP.NET Core cannot send unchanged.",
  );
}

export function reportDeepNesting(route: Place, deepest: number): Diagnostic {
  return diagnosticFor(
    route,
    `The response has more than ${String(deepest)} nested levels, which ASP.NET Core may not send.`,
  );
}

export function reportRouteOrder(route: RouteModel, earlier: RouteModel): Diagnostic {
  return diagnosticFor(
    route,
    `${describe(earlier)} answers some of the same requests first, but ASP.NET Core would choose this route for them.`,
  );
}

export function reportRouteBehindLostRoute(route: RouteModel, earlier: RouteModel): Diagnostic {
  return diagnosticFor(
    route,
    `${describe(earlier)} answers some of the same requests first and is not converted, so this route would answer them.`,
  );
}

export function reportRouteBehindLostMiddleware(
  route: RouteModel,
  { source }: MiddlewareModel,
): Diagnostic {
  return diagnosticFor(
    route,
    `The middleware at line ${String(source.line)} runs before this route and is not converted.`,
  );
}

function describe({ method, path, source }: RouteModel): string {
  return `The earlier route ${method} ${path} at line ${String(source.line)}`;
}

function diagnosticFor({ source }: Place, message: string): Diagnostic {
  return { code: "unsupported-by-target", message, source };
}
