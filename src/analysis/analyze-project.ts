import ts from "typescript";
import type { Diagnostic } from "../models/diagnostic.js";
import type { RouteModel } from "../models/route.js";
import { isExpressSpecifier, loadsExpressIndirectly } from "./express-symbols.js";
import { type AppCall, findExpressUsages } from "./express-usage.js";
import type { Problem } from "./problem.js";
import { type FoundRoute, readRoutes } from "./routes.js";
import {
  isJavaScript,
  loadSourceProject,
  locate,
  locatePosition,
  type SourceProject,
} from "./source-project.js";

export interface ProjectAnalysis {
  routes: RouteModel[];
  diagnostics: Diagnostic[];
}

/** Reads the routes of an Express project and reports everything it cannot convert. */
export function analyzeProject(folder: string): ProjectAnalysis {
  const project = loadSourceProject(folder);
  const checker = project.program.getTypeChecker();
  const syntaxErrors: Diagnostic[] = [];
  const problems: Problem[] = [];
  const appCalls: AppCall[] = [];
  let appCount = 0;

  for (const file of project.files) {
    const syntaxError = findSyntaxError(file, project);
    if (syntaxError) {
      syntaxErrors.push(syntaxError);
      continue;
    }
    if (isJavaScript(file)) {
      problems.push(...findJavaScriptProblem(file));
      continue;
    }
    for (const usage of findExpressUsages(file, checker)) {
      if (usage.kind === "app-created") appCount += 1;
      else if (usage.kind === "app-call") appCalls.push(usage.appCall);
      else problems.push(usage.problem);
    }
  }

  const found = readRoutes(appCalls, checker);
  problems.push(...found.problems);
  if (appCount > 1) problems.push(...found.routes.map(reportMultipleApps));
  const routes = appCount > 1 ? [] : found.routes;
  return {
    routes: routes.map(({ route, node }) => ({ ...route, source: locate(node, project.root) })),
    diagnostics: sortBySource([
      ...syntaxErrors,
      ...problems.map(({ code, message, node }) => ({
        code,
        message,
        source: locate(node, project.root),
      })),
    ]),
  };
}

function findSyntaxError(file: ts.SourceFile, project: SourceProject): Diagnostic | undefined {
  const [error] = project.program.getSyntacticDiagnostics(file);
  return (
    error && {
      code: "syntax-error",
      message: `The file has a syntax error, so nothing in it is read: ${ts.flattenDiagnosticMessageText(error.messageText, " ")}`,
      source: locatePosition(file, error.start, project.root),
    }
  );
}

function findJavaScriptProblem(file: ts.SourceFile): Problem[] {
  const node = findNode(
    file,
    (candidate) =>
      loadsExpressIndirectly(candidate) ||
      (ts.isImportDeclaration(candidate) && isExpressSpecifier(candidate.moduleSpecifier)),
  );
  const message =
    "JavaScript files are not supported, so the Express code in this file is not read.";
  return node ? [{ code: "unsupported-source-language", message, node }] : [];
}

function findNode(node: ts.Node, matches: (node: ts.Node) => boolean): ts.Node | undefined {
  return matches(node) ? node : ts.forEachChild(node, (child) => findNode(child, matches));
}

/** One app may be mounted on another, or run as a separate server. Neither is converted. */
function reportMultipleApps({ node }: FoundRoute): Problem {
  const message = "The project creates more than one Express app, so its routes are not converted.";
  return { code: "unsupported-multiple-apps", message, node };
}

function sortBySource(diagnostics: readonly Diagnostic[]): Diagnostic[] {
  return diagnostics.toSorted(({ source: a }, { source: b }) => {
    if (a.file !== b.file) return a.file < b.file ? -1 : 1;
    return a.line - b.line;
  });
}
