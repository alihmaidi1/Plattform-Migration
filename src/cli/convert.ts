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

export interface Conversion {
  /** The converted routes. When there is none, no file was written. */
  routes: RouteModel[];
  /** The converted calls of `app.use` with functions of the project. */
  middleware: MiddlewareModel[];
  diagnostics: Diagnostic[];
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
  return {
    routes,
    middleware,
    diagnostics: sortBySource([...analysis.diagnostics, ...diagnostics]),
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
