import { basename, dirname, join, resolve } from "node:path";
import { analyzeProject } from "../analysis/index.js";
import { generateProject } from "../generation/index.js";
import { compareSources, type Diagnostic, type RouteModel } from "../models/index.js";
import { checkFolders, checkSeparate } from "./check-folders.js";
import { NOTHING_WRITTEN } from "./stop-error.js";
import { stopOnDiskError } from "./stop-on-disk-error.js";
import { writeFiles } from "./write-files.js";

export interface Conversion {
  /** The converted routes. When there is none, no file was written. */
  routes: RouteModel[];
  diagnostics: Diagnostic[];
}

/** Converts an Express project into a new ASP.NET Core project. Throws when it has to stop. */
export function convert(source: string, output: string): Conversion {
  const analysis = stopOnDiskError(NOTHING_WRITTEN, () => {
    checkFolders(source, output);
    return analyzeProject(source);
  });
  const { files, routes, diagnostics } = generateProject(
    basename(resolve(source)),
    analysis.routes,
  );
  if (routes.length > 0) {
    // A folder inside the output can be a link into the source.
    stopOnDiskError(NOTHING_WRITTEN, () => {
      for (const { path } of files) checkFileOutsideSource(source, output, path);
    });
    writeFiles(output, files);
  }
  return {
    routes,
    diagnostics: [...analysis.diagnostics, ...diagnostics].sort((a, b) =>
      compareSources(a.source, b.source),
    ),
  };
}

function checkFileOutsideSource(source: string, output: string, path: string): void {
  checkSeparate(source, dirname(join(output, path)));
}
