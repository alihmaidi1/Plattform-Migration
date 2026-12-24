import type ts from "typescript";
import { HTTP_METHODS, mayBeInFolder } from "../../models/index.js";
import { type Problem, reportAffectedMiddleware } from "../problems/index.js";
import type { FoundMiddleware } from "../routes/index.js";
import { findCause } from "./find-cause.js";
import type { Interference } from "./find-interferences.js";

/** No literal path in an Express project has segments like these, only a pattern matches them. */
const ANYTHING_BELOW = "/*".repeat(20);

/**
 * Keeps the middleware that Express reaches as it stands in the code. The other one is reported,
 * and is unsupported code itself for whatever stands below it.
 */
export function collectReachableMiddleware(
  found: readonly FoundMiddleware[],
  interferences: readonly Interference[],
  loadedFiles: ReadonlySet<ts.SourceFile>,
): { middleware: FoundMiddleware[]; interferences: Interference[]; problems: Problem[] } {
  const middleware: FoundMiddleware[] = [];
  const all = [...interferences];
  const problems: Problem[] = [];
  for (const one of found) {
    const cause = findFolderCause(one, all, loadedFiles);
    if (cause) {
      problems.push(reportAffectedMiddleware(one.call, cause));
      all.push(interfereAt(one));
    } else middleware.push(one);
  }
  return { middleware, interferences: all, problems };
}

/**
 * Code that covers the whole folder, such as a login for `/admin` above a middleware for `/admin`
 * or `/admin/top`. Code for a part of the folder has its own report, and only its requests differ.
 */
function findFolderCause(
  { path, call }: FoundMiddleware,
  interferences: readonly Interference[],
  loadedFiles: ReadonlySet<ts.SourceFile>,
): Interference | undefined {
  const below = `${path === "/" ? "" : path}${ANYTHING_BELOW}`;
  return HTTP_METHODS.map((method) =>
    findCause({ call, requests: { method, path: below } }, interferences, loadedFiles),
  ).find((cause) => cause !== undefined);
}

function interfereAt({ path, call }: FoundMiddleware): Interference {
  return {
    file: call.getSourceFile(),
    position: call.getStart(),
    timing: "in-place",
    mayAffect: (route) => mayBeInFolder(route.path, path),
  };
}
