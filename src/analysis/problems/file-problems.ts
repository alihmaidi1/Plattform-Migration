import ts from "typescript";
import { type Problem, problemAt } from "./problem.js";

export function reportSyntaxError(error: ts.DiagnosticWithLocation): Problem {
  const reason = ts.flattenDiagnosticMessageText(error.messageText, " ");
  return {
    code: "syntax-error",
    message: `The file has a syntax error, so nothing in it is read: ${reason}`,
    file: error.file,
    position: error.start,
  };
}

export function reportMissingImport(specifier: ts.Node): Problem {
  return problemAt(
    specifier,
    "unresolved-import",
    "The imported file does not exist, so routes that it adds, or that are added through it, are not read.",
  );
}

export function reportJavaScriptFile(node: ts.Node): Problem {
  return problemAt(
    node,
    "unsupported-source-language",
    "JavaScript files are not supported, so the Express code in this file is not read.",
  );
}
