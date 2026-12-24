import ts from "typescript";
import type { Input } from "../../models/index.js";
import { findConstant, findConstantValue } from "./find-constant.js";
import type { HandlerScope } from "./handler-scope.js";
import { unwrap } from "./unwrap.js";

/** Finds which value of the request an expression reads, such as `req.params.id`. */
export function findInput(expression: ts.Expression, scope: HandlerScope): Input | undefined {
  const node = unwrap(expression);
  const constant = findConstant(node, scope);
  if (constant && ts.isBindingElement(constant)) return findTakenInput(constant, scope);
  if (constant) return constant.initializer && findInput(constant.initializer, scope);
  const name = findAccessedName(node);
  return name && findNamedInput(name.target, name.text, scope);
}

/** The input of one name in `const { id } = req.params`. */
export function findTakenInput(element: ts.BindingElement, scope: HandlerScope): Input | undefined {
  const { parent, name, propertyName = name, dotDotDotToken, initializer } = element;
  const declaration = parent.parent;
  if (dotDotDotToken || initializer || !ts.isIdentifier(name)) return;
  if (!ts.isVariableDeclaration(declaration) || !declaration.initializer) return;
  if (!ts.isIdentifier(propertyName) && !ts.isStringLiteral(propertyName)) return;
  return findNamedInput(declaration.initializer, propertyName.text, scope);
}

/** Where `req.params` or `req.query` takes its values from, also through a constant. */
export function findInputSource(
  expression: ts.Expression,
  scope: HandlerScope,
): Input["from"] | undefined {
  const node = unwrap(expression);
  const value = findConstantValue(node, scope);
  if (value) return findInputSource(value, scope);
  if (!ts.isPropertyAccessExpression(node)) return;
  const target = unwrap(node.expression);
  if (!ts.isIdentifier(target)) return;
  if (scope.checker.getSymbolAtLocation(target) !== scope.request) return;
  if (node.name.text === "params") return "path";
  return node.name.text === "query" ? "query" : undefined;
}

function findNamedInput(
  target: ts.Expression,
  name: string,
  scope: HandlerScope,
): Input | undefined {
  const from = findInputSource(target, scope);
  if (!from) return;
  // In Express 4, req.query.toString is a function that every object has.
  const isKnown = from === "path" ? scope.pathParameters.includes(name) : !(name in {});
  return isKnown ? { kind: "input", from, name } : undefined;
}

/** Splits `target.text` and `target["text"]`. */
function findAccessedName(
  node: ts.Expression,
): { target: ts.Expression; text: string } | undefined {
  if (ts.isPropertyAccessExpression(node)) return { target: node.expression, text: node.name.text };
  if (!ts.isElementAccessExpression(node)) return;
  const { argumentExpression: key } = node;
  return ts.isStringLiteralLike(key) ? { target: node.expression, text: key.text } : undefined;
}
