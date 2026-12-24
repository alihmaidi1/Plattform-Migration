import { basename } from "node:path";
import ts from "typescript";
import type { HttpMethod } from "../../models/index.js";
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

export function reportMiddleware(call: ts.Node): Problem {
  return problemAt(
    call,
    "unsupported-middleware",
    "app.use() is not supported here. It can change the response of every route. At the top level, app.use(express.json()) without options is converted, and so are functions of the project, also behind a plain path.",
  );
}

/** The new project would have to ask the function about some requests of a route only. */
export function reportPartialMiddleware(call: ts.Node, path: string): Problem {
  return problemAt(
    call,
    "unsupported-middleware",
    `The path of app.use() covers only some requests of the later route ${path}, and it stands below another route.`,
  );
}

/** Express then gives `undefined`. */
export function reportMissingPathValue(middleware: ts.Node, name: string): Problem {
  return problemAt(
    middleware,
    "unsupported-route-handler",
    `The function reads req.params.${name}, but the path here has no such parameter.`,
  );
}

/** The new project reads the body before it looks for a route. */
export function reportRouteBeforeBody(route: ts.Node): Problem {
  return problemAt(
    route,
    "unsupported-request-body",
    "The route stands before app.use(express.json()). It answers a request with broken JSON, and the new project would not.",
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

export function reportDuplicateRoute(call: ts.Node, method: HttpMethod): Problem {
  return problemAt(
    call,
    "duplicate-route",
    `An earlier ${method} route matches the same path, so this one may never answer.`,
  );
}

/** The cause has its own problem too, with its full path. */
export function reportAffectedRoute(route: ts.Node, cause: Place): Problem {
  return problemAt(
    route,
    "affected-route",
    `The unsupported code at ${describePlace(cause)} may run before this route and answer first or change its response.`,
  );
}

export function reportAffectedMiddleware(call: ts.Node, cause: Place): Problem {
  return problemAt(
    call,
    "unsupported-middleware",
    `The unsupported code at ${describePlace(cause)} may run before this call and answer first or change its response.`,
  );
}

interface Place {
  file: ts.SourceFile;
  position: number;
}

function describePlace({ file, position }: Place): string {
  const { line } = ts.getLineAndCharacterOfPosition(file, position);
  return `${basename(file.fileName)}:${String(line + 1)}`;
}

export function reportPathNotLiteral(path: ts.Node): Problem {
  return problemAt(path, "unsupported-route-path", "The route path is not a string literal.");
}

export function reportPathPattern(path: ts.Node): Problem {
  return problemAt(
    path,
    "unsupported-route-path",
    "The route path has pattern characters, a parameter that is not a whole segment or is repeated, or characters that are not plain URL text.",
  );
}

export function reportHandlerCount(call: ts.Node): Problem {
  return problemAt(call, "unsupported-route-handler", "The route has no path or no handler.");
}

export function reportHandlerNotFound(handler: ts.Node): Problem {
  return problemAt(handler, "unsupported-route-handler", HANDLER_NOT_FOUND);
}

/** True when the code names no function of the project at all. */
export function isHandlerNotFound({ message }: Problem): boolean {
  return message === HANDLER_NOT_FOUND;
}

const HANDLER_NOT_FOUND =
  "The handler is neither an inline function nor the name of one at the top level of a project file.";

export function reportHandlerParameters(handler: ts.Node): Problem {
  return problemAt(
    handler,
    "unsupported-route-handler",
    "The function is not a plain one with a request, a response and nothing but next after them.",
  );
}

export function reportHandlerWithoutAnswer(handler: ts.Node): Problem {
  return problemAt(
    handler,
    "unsupported-route-handler",
    "The function can end without a response. The request would wait forever, unless the caller answers it, which is not supported.",
  );
}

export function reportStatement(statement: ts.Node): Problem {
  return problemAt(
    statement,
    "unsupported-route-handler",
    "The handler does something here that is not supported. It can read req.params, req.query and req.body, call functions that compute a value, use if, and end with res.json() or res.status().json().",
  );
}

export function reportMiddlewareStatement(statement: ts.Node): Problem {
  return problemAt(
    statement,
    "unsupported-route-handler",
    "The function does something here that is not supported. It can read req.params, req.query and req.body, call functions that compute a value, use if, and end with res.json(), res.status().json() or next() without a value.",
  );
}

export function reportMixedEndings(statement: ts.Node): Problem {
  return problemAt(
    statement,
    "unsupported-route-handler",
    "One branch sends a response without a return, so the code after it may run as well.",
  );
}

export function reportCondition(condition: ts.Node): Problem {
  return problemAt(
    condition,
    "unsupported-route-handler",
    "The condition is not supported. It can check a value of req.params, req.query, req.body, a parameter or a function, or compare one with a literal, undefined or another one through === and !==.",
  );
}

export function reportResponseStatus(status: ts.Node, lowest: number, highest: number): Problem {
  return problemAt(
    status,
    "unsupported-response-status",
    `The response status is not a number from ${String(lowest)} to ${String(highest)} that allows a body and stands in the code. For a parameter, this holds for every call of the function.`,
  );
}

export function reportMissingBody(value: ts.Node): Problem {
  return problemAt(
    value,
    "unsupported-response-body",
    "The whole response is a value that can be missing, such as one of req.query or req.body. Express then sends no JSON.",
  );
}

export function reportResponseBody(value: ts.Node): Problem {
  return problemAt(
    value,
    "unsupported-response-body",
    "The response body is not a static JSON literal.",
  );
}

export function reportUnclearField(field: ts.Node): Problem {
  return problemAt(
    field,
    "unsupported-response-body",
    "The value of this field can be both null and undefined. Express sends the one and leaves out the other.",
  );
}

export function reportBodyAboveParser(call: ts.Node): Problem {
  return problemAt(
    call,
    "unsupported-request-body",
    "The function reads req.body, but stands above app.use(express.json()), where the body is not read yet.",
  );
}

export function reportBodyWithoutParser(body: ts.Node): Problem {
  return problemAt(
    body,
    "unsupported-request-body",
    "req.body is read, but the project does not call app.use(express.json()) in a way that is supported.",
  );
}
