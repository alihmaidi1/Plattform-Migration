import type { Diagnostic, RouteModel } from "../../models/index.js";

export function reportTildePath(route: RouteModel): Diagnostic {
  return diagnosticFor(
    route,
    'ASP.NET Core does not start with a route path that begins with "/~".',
  );
}

export function reportBrokenText(route: RouteModel): Diagnostic {
  return diagnosticFor(
    route,
    "The response has text with half of a surrogate pair, which ASP.NET Core cannot send unchanged.",
  );
}

export function reportDeepNesting(route: RouteModel, deepest: number): Diagnostic {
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

function describe({ method, path, source }: RouteModel): string {
  return `The earlier route ${method} ${path} at line ${String(source.line)}`;
}

function diagnosticFor({ source }: RouteModel, message: string): Diagnostic {
  return { code: "unsupported-by-target", message, source };
}
