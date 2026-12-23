import type ts from "typescript";
import {
  type ExpressUsage,
  findExpressUsages,
  importsApp,
  loadsExpress,
} from "../express/index.js";
import { findImports } from "../imports/index.js";
import {
  type Problem,
  reportAppLoad,
  reportJavaScriptFile,
  reportMissingImport,
  reportSyntaxError,
} from "../problems/index.js";
import { findNodes, isJavaScript, isMissingFile, type SourceProject } from "../project/index.js";
import { loadsWholeApp } from "./loads-whole-app.js";

interface FileScan {
  usages: ExpressUsage[];
  /** Code that may use the app, although nobody can say how. */
  unreadCode: Problem[];
  missingImports: Problem[];
}

/** Finds what one file does with Express, or why the file cannot be read. */
export function scanFile(file: ts.SourceFile, project: SourceProject): FileScan {
  const [syntaxError] = project.program.getSyntacticDiagnostics(file);
  if (syntaxError) return scanOfUnreadFile([reportSyntaxError(syntaxError)]);
  if (isJavaScript(file)) return scanOfUnreadFile(reportExpressInJavaScript(file, project));
  return {
    usages: findExpressUsages(file, project.checker),
    unreadCode: reportAppLoads(file, project),
    missingImports: reportMissingImports(file, project),
  };
}

function scanOfUnreadFile(unreadCode: Problem[]): FileScan {
  return { usages: [], unreadCode, missingImports: [] };
}

function reportAppLoads(file: ts.SourceFile, project: SourceProject): Problem[] {
  return findNodes(file, (node) => loadsWholeApp(node, project)).map(reportAppLoad);
}

function reportMissingImports(file: ts.SourceFile, project: SourceProject): Problem[] {
  return findImports(file)
    .filter((specifier) => isMissingFile(specifier, project))
    .map(reportMissingImport);
}

/** One problem for the whole file, at the first place that uses Express or the app. */
function reportExpressInJavaScript(file: ts.SourceFile, project: SourceProject): Problem[] {
  const [node] = findNodes(
    file,
    (node) =>
      loadsExpress(node) || importsApp(node, project.checker) || loadsWholeApp(node, project),
  );
  return node ? [reportJavaScriptFile(node)] : [];
}
