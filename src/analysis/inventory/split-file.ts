import ts from "typescript";
import { findAppCall, findAppDeclaration, findRequiredSpecifier } from "../express/index.js";
import { canReadFile, findModuleFile, type SourceProject } from "../project/index.js";
import { unwrap } from "../syntax/index.js";
import type { CodePart } from "./code-part.js";
import { findListenCode } from "./find-listen-call.js";
import { runsCode } from "./runs-code.js";

/** What decides how the code of a file is split. */
export interface SplitContext {
  project: SourceProject;
  /** The calls that make every generated project read JSON bodies. */
  bodyParsers: readonly ts.CallExpression[];
}

/** Splits a file into its parts. Types and imports of project files are none, because they do nothing. */
export function splitFile(file: ts.SourceFile, context: SplitContext): CodePart[] {
  // Nothing inside such a file is converted, so it counts as a whole.
  if (!canReadFile(file, context.project)) return [describeWholeFile(file)];
  return file.statements.flatMap((statement) => splitStatement(statement, context));
}

export function describeWholeFile(file: ts.SourceFile): CodePart {
  return { kind: "file", name: "", node: file, declarations: [], runs: true };
}

function splitStatement(statement: ts.Statement, context: SplitContext): CodePart[] {
  const { project } = context;
  if (isWithoutCode(statement)) return [];
  if (ts.isImportDeclaration(statement)) return splitImport(statement, project);
  if (ts.isVariableStatement(statement)) return splitVariables(statement, project);
  if (ts.isFunctionDeclaration(statement)) {
    return [declare("function", statement, statement.name?.text)];
  }
  if (ts.isClassDeclaration(statement)) {
    return [{ ...declare("class", statement, statement.name?.text), runs: runsCode(statement) }];
  }
  if (ts.isEnumDeclaration(statement)) return [declare("value", statement, statement.name.text)];
  if (ts.isExportAssignment(statement)) return splitDefault(statement);
  if (ts.isExpressionStatement(statement)) return splitExpression(statement, context);
  return [describeStart(statement)];
}

/** True for types, exports of names, `"use strict"` and an empty statement. */
function isWithoutCode(statement: ts.Statement): boolean {
  if (ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement)) return true;
  if (ts.isExportDeclaration(statement) || ts.isEmptyStatement(statement)) return true;
  if (ts.isImportEqualsDeclaration(statement)) return true;
  if (ts.isFunctionDeclaration(statement) && !statement.body) return true;
  if (ts.isExpressionStatement(statement) && ts.isStringLiteral(statement.expression)) return true;
  const modifiers = ts.canHaveModifiers(statement) ? ts.getModifiers(statement) : undefined;
  return modifiers?.some(({ kind }) => kind === ts.SyntaxKind.DeclareKeyword) ?? false;
}

/** `import "dotenv/config"` runs code of a package. Other imports count where their names are used. */
function splitImport(statement: ts.ImportDeclaration, project: SourceProject): CodePart[] {
  const { importClause, moduleSpecifier } = statement;
  if (importClause || isProjectFile(moduleSpecifier, project)) return [];
  return [describeStart(statement)];
}

/** True for the `"./job"` of an import, whose code has parts of its own. */
function isProjectFile(specifier: ts.Expression | undefined, project: SourceProject): boolean {
  if (!specifier || !ts.isStringLiteralLike(specifier)) return false;
  const file = findModuleFile(specifier, project);
  return file !== undefined && project.files.includes(file);
}

/** The `"./job"` of `require("./job")` and `await import("./job")`. */
function findLoadedName(node: ts.Expression): ts.Expression | undefined {
  const value = unwrap(node);
  return findRequiredSpecifier(ts.isAwaitExpression(value) ? unwrap(value.expression) : value);
}

function splitVariables(statement: ts.VariableStatement, project: SourceProject): CodePart[] {
  return statement.declarationList.declarations.flatMap((declaration) => {
    const { name, initializer } = declaration;
    if (initializer && findLoadedName(initializer)) return [];
    const listenCode = initializer && findListenCode(initializer, project.checker);
    const part: CodePart = {
      kind: initializer && isFunction(unwrap(initializer)) ? "function" : "value",
      name: name.getText().replace(/\s+/g, " "),
      node: declaration,
      declarations: [declaration, ...findBindings(name)],
      runs: initializer !== undefined && runsCode(initializer),
    };
    const isBuiltIn = listenCode !== undefined || createsApp(declaration, project.checker);
    return [
      isBuiltIn ? { ...part, isBuiltIn } : part,
      ...(listenCode ?? []).map((code) => describeStart(code)),
    ];
  });
}

function createsApp(declaration: ts.VariableDeclaration, checker: ts.TypeChecker): boolean {
  const symbol = checker.getSymbolAtLocation(declaration.name);
  return symbol !== undefined && findAppDeclaration(symbol, checker) === declaration;
}

function isFunction(node: ts.Expression): boolean {
  return ts.isArrowFunction(node) || ts.isFunctionExpression(node);
}

/** The `a` and `b` of `const { a, b: [c] } = value`, with those inside. */
function findBindings(name: ts.BindingName): ts.BindingElement[] {
  if (ts.isIdentifier(name)) return [];
  return name.elements.flatMap((element) =>
    ts.isBindingElement(element) ? [element, ...findBindings(element.name)] : [],
  );
}

/** `export default app;` only gives a name to something else. */
function splitDefault(statement: ts.ExportAssignment): CodePart[] {
  const value = unwrap(statement.expression);
  if (ts.isIdentifier(value)) return [];
  const part = declare(isFunction(value) ? "function" : "value", statement, "default");
  return [{ ...part, runs: runsCode(value) }];
}

function splitExpression(
  statement: ts.ExpressionStatement,
  { project, bodyParsers }: SplitContext,
): CodePart[] {
  const { expression } = statement;
  if (isProjectFile(findLoadedName(expression), project)) return [];
  const listenCode = findListenCode(expression, project.checker);
  if (listenCode) {
    return [
      { ...describeStart(statement), isBuiltIn: true },
      ...listenCode.map((code) => describeStart(code)),
    ];
  }
  if (bodyParsers.some((call) => call === expression)) {
    return [{ ...describeStart(statement), isBuiltIn: true }];
  }
  const kind = startsWithAppCall(expression, project.checker) ? "app-call" : "start-up";
  return [describeStart(statement, kind)];
}

/** True for `app.get(...)`, also with other calls behind it. */
function startsWithAppCall(node: ts.Expression, checker: ts.TypeChecker): boolean {
  if (findAppCall(node, checker)) return true;
  const isLink = ts.isCallExpression(node) || ts.isPropertyAccessExpression(node);
  return isLink && startsWithAppCall(node.expression, checker);
}

function declare(kind: CodePart["kind"], node: ts.Statement, name = "default"): CodePart {
  return { kind, name, node, declarations: [node], runs: false };
}

function describeStart(code: ts.Node, kind: "start-up" | "app-call" = "start-up"): CodePart {
  const [line = ""] = code.getText().split(/\r?\n/);
  return { kind, name: line.trim(), node: code, declarations: [], runs: true };
}
