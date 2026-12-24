import ts from "typescript";
import { findRequiredSpecifier, findSymbol, isImportName, isInType } from "../express/index.js";
import { findModuleFile, findNodes, type SourceProject } from "../project/index.js";
import { followAlias } from "../syntax/index.js";
import type { CodePart } from "./code-part.js";

/** The parts that run at the start, and all that they use, directly or through others. */
export function findUsedParts(
  parts: readonly CodePart[],
  files: ReadonlySet<ts.SourceFile>,
  project: SourceProject,
): ReadonlySet<CodePart> {
  const byDeclaration = new Map(
    parts.flatMap((part) => part.declarations.map((node) => [node, part] as const)),
  );
  const used = new Set(parts.filter(({ runs }) => runs));
  const use = (declarations: readonly ts.Node[]) => {
    for (const declaration of declarations) {
      const part = byDeclaration.get(declaration);
      if (part) used.add(part);
    }
  };
  use(findRequiredFiles(files, project).flatMap((file) => findExported(file, project.checker)));
  // The loop also visits the parts that are added while it runs.
  for (const { node } of used) use(findUsedDeclarations(node, project.checker));
  return used;
}

/** The compiler does not say which names of `require("./rules")` are used, so all of them may be. */
function findRequiredFiles(
  files: ReadonlySet<ts.SourceFile>,
  project: SourceProject,
): ts.SourceFile[] {
  return [...files]
    .flatMap((file) => findNodes(file, ts.isCallExpression))
    .flatMap((call) => findRequiredSpecifier(call) ?? [])
    .filter(ts.isStringLiteralLike)
    .flatMap((specifier) => findModuleFile(specifier, project) ?? []);
}

/** Everything that a module gives to whoever has it as a whole, also from other files. */
function findExported(
  file: ts.SourceFile,
  checker: ts.TypeChecker,
  seen: ReadonlySet<ts.Node> = new Set(),
): ts.Node[] {
  const module = seen.has(file) ? undefined : checker.getSymbolAtLocation(file);
  if (!module) return [];
  // getExportsOfModule leaves out `export =`.
  const assigned = module.exports?.get(ts.InternalSymbolName.ExportEquals);
  return [...checker.getExportsOfModule(module), ...(assigned ? [assigned] : [])]
    .flatMap((symbol) => followAlias(symbol, checker)?.declarations ?? [])
    .flatMap((found) =>
      ts.isSourceFile(found) ? findExported(found, checker, new Set([...seen, file])) : [found],
    );
}

/** What the names in the code stand for. For a module as a whole, this is all that it exports. */
function findUsedDeclarations(code: ts.Node, checker: ts.TypeChecker): ts.Node[] {
  return findNodes(code, ts.isIdentifier)
    .filter(ts.isIdentifier)
    .filter((name) => !isImportName(name) && !isInType(name))
    .flatMap((name) => {
      const symbol = followAlias(findSymbol(name, checker), checker);
      const declarations = symbol?.declarations ?? [];
      const isWhole = !isReadByName(name, checker);
      return declarations.flatMap((found) => {
        if (!ts.isSourceFile(found)) return [found];
        return isWhole ? findExported(found, checker) : [];
      });
    });
}

/** True for `rules` in `rules.isKnown`, whose own name is found on its own. */
function isReadByName({ parent }: ts.Identifier, checker: ts.TypeChecker): boolean {
  if (!ts.isPropertyAccessExpression(parent)) return false;
  return checker.getSymbolAtLocation(parent.name) !== undefined;
}
