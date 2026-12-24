import { relative, sep } from "node:path";
import type ts from "typescript";
import { findLoadedFiles, type KnownImports } from "../imports/index.js";
import type { SourceProject } from "../project/index.js";

/** `users.test.ts`, `users.spec.ts` and every file in a folder `test`, `tests` or `__tests__`. */
const TEST_FILE = /(?:^|\/)(?:tests?|__tests__)\/|\.(?:test|spec)\.[cm]?[jt]sx?$/;

/**
 * The files that run with the app: the file that creates it, those that load that file, such as
 * `server.ts`, and all that these load. A test loads the app too, but does not run with it.
 */
export function findRunningFiles(
  appFile: ts.SourceFile,
  project: SourceProject,
): ReadonlySet<ts.SourceFile> {
  const known: KnownImports = new Map();
  const own = findLoadedFiles(appFile, project, known);
  const loaded = project.files
    .filter((file) => !isTest(file, project))
    .map((file) => findLoadedFiles(file, project, known))
    .filter((files) => files.has(appFile));
  const all = [own, ...loaded].flatMap((files) => [...files]);
  return new Set(all.filter((file) => file === appFile || !isTest(file, project)));
}

function isTest(file: ts.SourceFile, { root }: SourceProject): boolean {
  return TEST_FILE.test(relative(root, file.fileName).split(sep).join("/"));
}
