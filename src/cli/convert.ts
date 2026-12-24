import { basename, dirname, join, resolve } from "node:path";
import { analyzeProject, type ProjectAnalysis } from "../analysis/index.js";
import { generateProject } from "../generation/index.js";
import {
  type Diagnostic,
  type GeneratedFile,
  type MiddlewareModel,
  type RouteModel,
  sortBySource,
} from "../models/index.js";
import { NOTHING_WRITTEN, stopOnDiskError } from "./errors/index.js";
import { checkFolders, checkSeparate, writeFiles } from "./files/index.js";
import { type Inventory, takeInventory } from "./take-inventory.js";

export interface Conversion {
  /** The converted routes. When there is none, no file was written. */
  routes: RouteModel[];
  /** The converted calls of `app.use` with functions of the project. */
  middleware: MiddlewareModel[];
  diagnostics: Diagnostic[];
  /** The result of every part of the project. Missing when no file was written. */
  inventory?: Inventory;
}

/** Converts an Express project into a new ASP.NET Core project. Throws when it has to stop. */
export function convert(source: string, output: string): Conversion {
  const analysis = readSource(source, output);
  const sourceName = basename(resolve(source));
  const { files, routes, middleware, diagnostics } = generateProject(
    sourceName,
    analysis.routes,
    analysis.requestBody,
    analysis.middleware,
  );
  if (routes.length > 0) {
    checkTargets(source, output, files);
    writeFiles(output, files);
  }
  const isWritten = routes.length > 0;
  const results = {
    routes,
    middleware: isWritten ? middleware : [],
    diagnostics: sortBySource([
      ...analysis.diagnostics,
      ...diagnostics,
      ...(isWritten ? [] : middleware.map(reportUnusedMiddleware)),
    ]),
  };
  if (!isWritten) return results;
  return { ...results, inventory: takeInventory(analysis.parts ?? [], results) };
}

/** Without a route, nothing is written, so nothing would run the middleware. */
function reportUnusedMiddleware({ source }: MiddlewareModel): Diagnostic {
  return {
    code: "unsupported-middleware",
    message: "No route is converted, and middleware alone is not written.",
    source,
  };
}

function readSource(source: string, output: string): ProjectAnalysis {
  return stopOnDiskError(NOTHING_WRITTEN, () => {
    checkFolders(source, output);
    return analyzeProject(source);
  });
}

/** A folder inside the output can be a link into the source. */
function checkTargets(source: string, output: string, files: readonly GeneratedFile[]): void {
  stopOnDiskError(NOTHING_WRITTEN, () => {
    for (const { path } of files) checkSeparate(source, dirname(join(output, path)));
  });
}
