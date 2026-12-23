import ts from "typescript";
import {
  type AppCall,
  type ExpressUsage,
  findExpressUsages,
  loadsExpress,
  reportUsage,
} from "./express/index.js";
import { type Problem, reportJavaScriptFile, reportSyntaxError } from "./problems/index.js";
import { isJavaScript, type SourceProject } from "./project/index.js";

export interface ScanResult {
  appCount: number;
  appCalls: AppCall[];
  problems: Problem[];
}

/** Finds every use of Express in the project, and the files that cannot be read. */
export function scanFiles({ files, program, checker }: SourceProject): ScanResult {
  const fileProblems: Problem[] = [];
  const usages: ExpressUsage[] = [];
  for (const file of files) {
    const [syntaxError] = program.getSyntacticDiagnostics(file);
    if (syntaxError) fileProblems.push(reportSyntaxError(syntaxError));
    else if (isJavaScript(file)) fileProblems.push(...reportExpressInJavaScript(file));
    else usages.push(...findExpressUsages(file, checker));
  }
  return {
    appCount: usages.filter((usage) => usage.kind === "app-created").length,
    appCalls: usages.flatMap((usage) => (usage.kind === "app-call" ? [usage.appCall] : [])),
    problems: [...fileProblems, ...usages.flatMap(reportUsage)],
  };
}

function reportExpressInJavaScript(file: ts.SourceFile): Problem[] {
  const node = findNode(file, loadsExpress);
  return node ? [reportJavaScriptFile(node)] : [];
}

function findNode(node: ts.Node, matches: (node: ts.Node) => boolean): ts.Node | undefined {
  return matches(node) ? node : ts.forEachChild(node, (child) => findNode(child, matches));
}
