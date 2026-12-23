import type { Diagnostic, RouteModel } from "../models/index.js";
import type { Conversion } from "./convert.js";

/** The text that the user sees after a conversion. */
export function formatReport({ routes, diagnostics }: Conversion, output: string): string {
  return [
    ...(routes.length > 0 ? [formatRoutes(routes, output)] : []),
    ...(diagnostics.length > 0 ? [formatProblems(diagnostics)] : []),
    ...(routes.length > 0 ? [`Run it with:\n  dotnet run --project "${output}"\n`] : []),
  ].join("\n");
}

function formatRoutes(routes: readonly RouteModel[], output: string): string {
  const lines = routes.map(
    ({ method, path, source }) => `  ${method} ${path}  (${source.file}:${String(source.line)})\n`,
  );
  return `Converted ${count(routes, "route")} to ${output}:\n${lines.join("")}`;
}

function formatProblems(diagnostics: readonly Diagnostic[]): string {
  const lines = diagnostics.map(
    ({ source, code, message }) =>
      `  ${source.file}:${String(source.line)}  ${code}\n    ${message}\n`,
  );
  return `Not converted, ${count(diagnostics, "problem")}:\n${lines.join("")}`;
}

function count(items: readonly unknown[], word: string): string {
  return `${String(items.length)} ${word}${items.length === 1 ? "" : "s"}`;
}
