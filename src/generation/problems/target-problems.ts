import type { Diagnostic, RouteModel } from "../../models/index.js";

export function reportTildePath({ source }: RouteModel): Diagnostic {
  return {
    code: "unsupported-by-target",
    message: 'ASP.NET Core does not start with a route path that begins with "/~".',
    source,
  };
}

export function reportBrokenText({ source }: RouteModel): Diagnostic {
  return {
    code: "unsupported-by-target",
    message:
      "The response has text with half of a surrogate pair, which ASP.NET Core cannot send unchanged.",
    source,
  };
}

export function reportDeepNesting({ source }: RouteModel, deepest: number): Diagnostic {
  return {
    code: "unsupported-by-target",
    message: `The response has more than ${String(deepest)} nested levels, which ASP.NET Core may not send.`,
    source,
  };
}
