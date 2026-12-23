import ts from "typescript";
import { exportsApp, findWholeModuleSpecifier } from "../express/index.js";
import { findModule, type SourceProject } from "../project/index.js";

/** True for `require("./app")` and other code that gets the whole module that exports the app. */
export function loadsWholeApp(node: ts.Node, project: SourceProject): boolean {
  const specifier = findWholeModuleSpecifier(node);
  if (!specifier || !ts.isStringLiteralLike(specifier)) return false;
  const module = findModule(specifier, project);
  return module !== undefined && exportsApp(module, project.checker);
}
