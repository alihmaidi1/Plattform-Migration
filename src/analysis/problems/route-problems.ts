import { basename } from "node:path";
import ts from "typescript";
import { type Problem, problemAt } from "./problem.js";

export function reportMultipleApps(route: ts.Node): Problem {
  return problemAt(
    route,
    "unsupported-multiple-apps",
    "The project creates more than one Express app, so its routes are not converted.",
  );
}

export function reportRouteOnUnsupportedVersion(route: ts.Node): Problem {
  return problemAt(
    route,
    "unsupported-express-version",
    "The project uses a version of Express that is not supported.",
  );
}

export function reportHttpMethod(call: ts.Node, method: string): Problem {
  return problemAt(
    call,
    "unsupported-http-method",
    `app.${method}() is not supported. Only GET routes are converted.`,
  );
}

export function reportMiddleware(call: ts.Node): Problem {
  return problemAt(
    call,
    "unsupported-middleware",
    "app.use() is not supported. It can change the response of every route.",
  );
}

export function reportAppCall(call: ts.Node, method: string): Problem {
  return problemAt(call, "unsupported-app-call", `app.${method}() is not supported.`);
}

export function reportIndirectRegistration(call: ts.Node): Problem {
  return problemAt(
    call,
    "unsupported-route-registration",
    "The route is not registered at the top level of the file that creates the app.",
  );
}

export function reportDuplicateRoute(call: ts.Node): Problem {
  return problemAt(
    call,
    "duplicate-route",
    "An earlier GET route matches the same path, so this one may never answer.",
  );
}

/** The cause has its own problem too, with its full path. */
export function reportAffectedRoute(
  route: ts.Node,
  cause: { file: ts.SourceFile; position: number },
): Problem {
  const { line } = ts.getLineAndCharacterOfPosition(cause.file, cause.position);
  const place = `${basename(cause.file.fileName)}:${String(line + 1)}`;
  return problemAt(
    route,
    "affected-route",
    `The unsupported code at ${place} may run before this route and answer first or change its response.`,
  );
}

export function reportPathNotLiteral(path: ts.Node): Problem {
  return problemAt(path, "unsupported-route-path", "The route path is not a string literal.");
}

export function reportPathPattern(path: ts.Node): Problem {
  return problemAt(
    path,
    "unsupported-route-path",
    "The route path has parameters, pattern characters or characters that are not plain URL text.",
  );
}

export function reportSeveralHandlers(call: ts.Node): Problem {
  return problemAt(
    call,
    "unsupported-route-handler",
    "The route has more than one handler or middleware.",
  );
}

export function reportHandlerNotInline(handler: ts.Node): Problem {
  return problemAt(handler, "unsupported-route-handler", "The handler is not an inline function.");
}

export function reportHandlerBody(handler: ts.Node): Problem {
  return problemAt(
    handler,
    "unsupported-route-handler",
    "The handler does more than send one JSON response with res.json() or res.status().json().",
  );
}

export function reportResponseStatus(status: ts.Node, lowest: number, highest: number): Problem {
  return problemAt(
    status,
    "unsupported-response-status",
    `The response status is not a literal from ${String(lowest)} to ${String(highest)} that allows a body.`,
  );
}

export function reportResponseBody(value: ts.Node): Problem {
  return problemAt(
    value,
    "unsupported-response-body",
    "The response body is not a static JSON literal.",
  );
}
