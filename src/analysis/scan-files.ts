import type ts from "typescript";
import {
  type AppCall,
  type ExpressUsage,
  findExpressUsages,
  importsApp,
  loadsExpress,
  reportUsage,
} from "./express/index.js";
import { findImports } from "./imports/index.js";
import { loadsWholeApp } from "./loads-whole-app.js";
import {
  type Problem,
  reportAppLoad,
  reportJavaScriptFile,
  reportMissingImport,
  reportSyntaxError,
} from "./problems/index.js";
import { findNodes, isJavaScript, isMissingFile, type SourceProject } from "./project/index.js";

export interface ScanResult {
  appCount: number;
  appCalls: AppCall[];
  usages: ExpressUsage[];
  /** Code that may use the app, although nobody can say how. Each is also one of the problems. */
  unreadCode: Problem[];
  problems: Problem[];
}

/** Finds every use of Express in the project, and the files that cannot be read. */
export function scanFiles(project: SourceProject): ScanResult {
  const { files, program, checker } = project;
  const unreadCode: Problem[] = [];
  const missingImports: Problem[] = [];
  const usages: ExpressUsage[] = [];
  for (const file of files) {
    const [syntaxError] = program.getSyntacticDiagnostics(file);
    if (syntaxError) unreadCode.push(reportSyntaxError(syntaxError));
    else if (isJavaScript(file)) unreadCode.push(...reportExpressInJavaScript(file, project));
    else {
      usages.push(...findExpressUsages(file, checker));
      unreadCode.push(...reportAppLoads(file, project));
      missingImports.push(...reportMissingImports(file, project));
    }
  }
  return {
    appCount: usages.filter((usage) => usage.kind === "app-created").length,
    appCalls: usages.flatMap((usage) => (usage.kind === "app-call" ? [usage.appCall] : [])),
    usages,
    unreadCode,
    problems: [...unreadCode, ...missingImports, ...usages.flatMap(reportUsage)],
  };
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
