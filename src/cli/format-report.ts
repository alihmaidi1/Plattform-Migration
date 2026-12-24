import {
  type Diagnostic,
  findFunctions,
  findLists,
  type RouteModel,
  type SourceLocation,
} from "../models/index.js";
import type { Conversion } from "./convert.js";

/** The text that the user sees after a conversion. */
export function formatReport({ routes, diagnostics }: Conversion, output: string): string {
  const lost = findLostComments(routes);
  return [
    ...(routes.length > 0 ? [formatRoutes(routes, output)] : []),
    ...(diagnostics.length > 0 ? [formatProblems(diagnostics)] : []),
    ...(lost.length > 0 ? [formatLostComments(lost)] : []),
    ...(routes.length > 0 ? [`Run it with:\n  dotnet run --project "${output}"\n`] : []),
  ].join("\n");
}

function formatRoutes(routes: readonly RouteModel[], output: string): string {
  const lines = routes.map(
    ({ method, path, source }) => `  ${method} ${path}  (${formatPlace(source)})\n`,
  );
  return `Converted ${count(routes, "route")} to ${output}:\n${lines.join("")}`;
}

/** The comments of the routes, and of the functions and lists that they use. */
function findLostComments(routes: readonly RouteModel[]): SourceLocation[] {
  const steps = routes.flatMap((route) => route.steps);
  return [...routes, ...findFunctions(steps), ...findLists(steps)].flatMap(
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

function formatPlace({ file, line }: SourceLocation): string {
  return `${file}:${String(line)}`;
}

function count(items: readonly unknown[], word: string): string {
  return `${String(items.length)} ${word}${items.length === 1 ? "" : "s"}`;
}
