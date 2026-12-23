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

function diagnosticFor({ source }: RouteModel, message: string): Diagnostic {
  return { code: "unsupported-by-target", message, source };
}
