import ts from "typescript";
import {
  type AppCall,
  type ExpressUsage,
  findExpressUsages,
  importsApp,
  loadsExpress,
  reportUsage,
} from "./express/index.js";
import { loadsWholeApp } from "./loads-whole-app.js";
import {
  type Problem,
  reportAppLoad,
  reportJavaScriptFile,
  reportSyntaxError,
} from "./problems/index.js";
import { isJavaScript, type SourceProject } from "./project/index.js";

export interface ScanResult {
  appCount: number;
  appCalls: AppCall[];
  problems: Problem[];
}

/** Finds every use of Express in the project, and the files that cannot be read. */
export function scanFiles(project: SourceProject): ScanResult {
  const { files, program, checker } = project;
  const fileProblems: Problem[] = [];
  const usages: ExpressUsage[] = [];
  for (const file of files) {
    const [syntaxError] = program.getSyntacticDiagnostics(file);
    if (syntaxError) fileProblems.push(reportSyntaxError(syntaxError));
    else if (isJavaScript(file)) fileProblems.push(...reportExpressInJavaScript(file, project));
    else {
      usages.push(...findExpressUsages(file, checker));
      fileProblems.push(...reportAppLoads(file, project));
    }
  }
  return {
    appCount: usages.filter((usage) => usage.kind === "app-created").length,
    appCalls: usages.flatMap((usage) => (usage.kind === "app-call" ? [usage.appCall] : [])),
    problems: [...fileProblems, ...usages.flatMap(reportUsage)],
  };
}

function reportAppLoads(file: ts.SourceFile, project: SourceProject): Problem[] {
  return findNodes(file, (node) => loadsWholeApp(node, project)).map(reportAppLoad);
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

/** Every node that matches, in source order. */
function findNodes(node: ts.Node, matches: (node: ts.Node) => boolean): ts.Node[] {
  const found = matches(node) ? [node] : [];
  // The braces matter: a returned value would stop forEachChild.
  ts.forEachChild(node, (child) => {
    found.push(...findNodes(child, matches));
  });
  return found;
}
