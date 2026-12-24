import ts from "typescript";
import type { Input } from "../../models/index.js";
import { unwrap } from "../syntax/index.js";
import { findConstantValue } from "./find-constant.js";
import type { FunctionScope } from "./function-scope.js";

/** Finds which value of the request `req.params.id`, `req.query["q"]` or `req.body` reads. */
export function findInput(node: ts.Expression, scope: FunctionScope): Input | undefined {
  if (isBody(node, scope)) {
    const { body: record } = scope;
    return { kind: "input", from: "body", name: "body", ...(record && { record }) };
  }
  const name = findAccessedName(node);
  return name && findNamedInput(name.target, name.text, scope);
}

/** The input of one name in `const { id } = req.params`. */
export function findTakenInput(
  element: ts.BindingElement,
  scope: FunctionScope,
): Input | undefined {
  const declaration = element.parent.parent;
  const name = findTakenName(element);
  if (name === undefined || !ts.isVariableDeclaration(declaration)) return;
  return declaration.initializer && findNamedInput(declaration.initializer, name, scope);
}

/** The `email` in `{ email: address }`. Nothing for a default, a rest or a pattern. */
export function findTakenName(element: ts.BindingElement): string | undefined {
  const { name, propertyName = name, dotDotDotToken, initializer } = element;
  if (dotDotDotToken || initializer || !ts.isIdentifier(name)) return;
  return ts.isIdentifier(propertyName) || ts.isStringLiteral(propertyName)
    ? propertyName.text
    : undefined;
}

/** Where `req.params` or `req.query` takes its values from, also through a constant. */
export function findInputSource(
  expression: ts.Expression,
  scope: FunctionScope,
): "path" | "query" | undefined {
  const node = unwrap(expression);
  const value = findConstantValue(node, scope);
  if (value) return findInputSource(value, scope);
  if (!ts.isPropertyAccessExpression(node) || !isRequest(unwrap(node.expression), scope)) return;
  if (node.name.text === "params") return "path";
  return node.name.text === "query" ? "query" : undefined;
}

function isBody(node: ts.Expression, scope: FunctionScope): boolean {
  if (!ts.isPropertyAccessExpression(node) || node.name.text !== "body") return false;
  return isRequest(unwrap(node.expression), scope);
}

function isRequest(node: ts.Expression, { request, project }: FunctionScope): boolean {
  if (!request || !ts.isIdentifier(node)) return false;
  return project.checker.getSymbolAtLocation(node) === request;
}

function findNamedInput(
  target: ts.Expression,
  name: string,
  scope: FunctionScope,
): Input | undefined {
  const from = findInputSource(target, scope);
  if (!from) return;
  const { pathParameters } = scope;
  // In Express 4, req.query.toString is a function that every object has.
  const isKnown =
    from === "path" && pathParameters !== "any" ? pathParameters.includes(name) : !(name in {});
  return isKnown ? { kind: "input", from, name } : undefined;
}

/** Splits `target.text` and `target["text"]`. */
export function findAccessedName(
  node: ts.Expression,
): { target: ts.Expression; text: string } | undefined {
  if (ts.isPropertyAccessExpression(node)) return { target: node.expression, text: node.name.text };
  if (!ts.isElementAccessExpression(node)) return;
  const { argumentExpression: key } = node;
  return ts.isStringLiteralLike(key) ? { target: node.expression, text: key.text } : undefined;
}
