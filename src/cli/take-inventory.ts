import {
  collectSteps,
  type Diagnostic,
  findCounters,
  findFunctions,
  findLists,
  identifyDeclaration,
  type MiddlewareModel,
  type ProjectPart,
  type RouteModel,
  type SourceLocation,
} from "../models/index.js";

/** The result of every part of the project. Each part is in one list. */
export interface Inventory {
  /** Also what every generated project does itself. */
  converted: ProjectPart[];
  notConverted: ProjectPart[];
  /** Those of `notConverted` without the calls on the app that a problem of the report is about. */
  unreported: ProjectPart[];
  unused: ProjectPart[];
}

interface Results {
  routes: readonly RouteModel[];
  middleware: readonly MiddlewareModel[];
  diagnostics: readonly Diagnostic[];
}

export function takeInventory(parts: readonly ProjectPart[], results: Results): Inventory {
  const isConverted = createConvertedTest(results);
  const problems = results.diagnostics.map(({ source }) => source);
  const converted = parts.filter((part) => part.use === "built-in" || isConverted(part));
  const others = parts.filter((part) => !converted.includes(part));
  const notConverted = others.filter(({ use }) => use === "used");
  return {
    converted,
    notConverted,
    unreported: notConverted.filter(
      (part) => part.kind !== "app-call" || !problems.some((place) => holds(part, place)),
    ),
    unused: others.filter(({ use }) => use === "unused"),
  };
}

function createConvertedTest({ routes, middleware }: Results): (part: ProjectPart) => boolean {
  const steps = collectSteps(routes, middleware);
  const names = new Set(
    [...findFunctions(steps), ...findLists(steps), ...findCounters(steps)].map(identifyDeclaration),
  );
  const calls = [...routes, ...middleware].map(({ source }) => source);
  const handlers = routes.flatMap(({ handler }) => handler ?? []);
  return (part) => {
    if (part.kind === "app-call") return calls.some((place) => holds(part, place));
    if (names.has(identifyDeclaration(part))) return true;
    return part.kind === "function" && handlers.some((place) => holds(part, place));
  };
}

function holds({ source, lastLine }: ProjectPart, { file, line }: SourceLocation): boolean {
  return file === source.file && line >= source.line && line <= lastLine;
}
