import {
  collectSteps,
  type Diagnostic,
  findFunctions,
  findBody,
  findLists,
  type MiddlewareModel,
  type ProjectPart,
  type RouteModel,
  type SourceLocation,
} from "../models/index.js";
import type { Conversion } from "./convert.js";
import type { Inventory } from "./take-inventory.js";

/** The text that the user sees after a conversion. */
export function formatReport(
  { routes, middleware, diagnostics, inventory }: Conversion,
  output: string,
): string {
  const lost = findLostComments(routes, middleware);
  return [
    ...(routes.length > 0 ? [formatRoutes(routes, output)] : []),
    ...formatBodies(routes),
    ...(middleware.length > 0 ? [formatMiddleware(middleware)] : []),
    ...(diagnostics.length > 0 ? [formatProblems(diagnostics)] : []),
    ...(lost.length > 0 ? [formatLostComments(lost)] : []),
    ...(inventory ? formatInventory(inventory) : []),
    ...(routes.length > 0 ? [`Run it with:\n  dotnet run --project "${output}"\n`] : []),
  ].join("\n");
}

function formatRoutes(routes: readonly RouteModel[], output: string): string {
  const lines = routes.map(
    ({ method, path, source }) => `  ${method} ${path}  (${formatPlace(source)})\n`,
  );
  return `Converted ${count(routes, "route")} to ${output}:\n${lines.join("")}`;
}

/** The routes whose body gets a class. This is where the answers can differ from those of Express. */
function formatBodies(routes: readonly RouteModel[]): string[] {
  const lines = routes.flatMap(({ method, path, source, steps }) => {
    const record = findBody(steps)?.record;
    if (!record) return [];
    const fields = record.fields.map(({ name, can }) => `${name} (${can[0] ?? ""})`);
    return [`  ${method} ${path}  (${formatPlace(source)})\n    ${fields.join(", ")}\n`];
  });
  if (lines.length === 0) return [];
  return [
    `Read the body into a class with these types, ${count(lines, "route")}. ASP.NET Core itself refuses a body that does not fit, with 400 or 415, and a field that is null counts as missing:\n${lines.join("")}`,
  ];
}

function formatMiddleware(middleware: readonly MiddlewareModel[]): string {
  const lines = middleware.map(({ path, source }) => `  ${path}  (${formatPlace(source)})\n`);
  return `Converted ${count(middleware, "call")} of app.use, for these paths and all below them:\n${lines.join("")}`;
}

/** The comments of the routes and middleware, and of the functions and lists that they use. */
function findLostComments(
  routes: readonly RouteModel[],
  middleware: readonly MiddlewareModel[],
): SourceLocation[] {
  const steps = collectSteps(routes, middleware);
  return [...middleware, ...routes, ...findFunctions(steps), ...findLists(steps)].flatMap(
    ({ lostComments }) => lostComments,
  );
}

/** The routes are converted, so this is not a list of problems. */
function formatLostComments(comments: readonly SourceLocation[]): string {
  const lines = comments.map((place) => `  ${formatPlace(place)}\n`);
  return `Not copied from converted routes, ${count(comments, "comment")}:\n${lines.join("")}`;
}

function formatProblems(diagnostics: readonly Diagnostic[]): string {
  const lines = diagnostics.map(({ source, code, message, cause }) => {
    const reason = cause ? `    The cause is at ${formatPlace(cause)}.\n` : "";
    return `  ${formatPlace(source)}  ${code}\n    ${message}\n${reason}`;
  });
  return `Not converted, ${count(diagnostics, "problem")}:\n${lines.join("")}`;
}

/** Routes, calls of app.use and their problems have lists of their own. */
function formatInventory({ converted, notConverted, unreported, unused }: Inventory): string[] {
  const carriedOver = converted.filter(({ kind, use }) => kind !== "app-call" && use === "used");
  const all = [...converted, ...notConverted, ...unused];
  const numbers = `${String(converted.length)} converted, ${String(notConverted.length)} not converted, ${String(unused.length)} not used`;
  return [
    ...formatParts("Converted with them", carriedOver),
    ...formatParts("Used by the app but not converted", unreported),
    ...formatParts("Not used by the app, so not converted", unused),
    `The project has ${count(all, "part")}: ${numbers}.\n`,
  ];
}

function formatParts(title: string, parts: readonly ProjectPart[]): string[] {
  if (parts.length === 0) return [];
  const lines = parts.map((part) => `  ${formatPart(part)}\n`);
  return [`${title}, ${count(parts, "part")}:\n${lines.join("")}`];
}

function formatPart({ kind, name, source }: ProjectPart): string {
  if (kind === "file") return source.file;
  const label = kind === "start-up" || kind === "app-call" ? "" : `${kind} `;
  return `${label}${name}  (${formatPlace(source)})`;
}

function formatPlace({ file, line }: SourceLocation): string {
  return `${file}:${String(line)}`;
}

function count(items: readonly unknown[], word: string): string {
  return `${String(items.length)} ${word}${items.length === 1 ? "" : "s"}`;
}
