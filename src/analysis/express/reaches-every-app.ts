import ts from "typescript";

const SHARED_BY_ALL_APPS = ["application", "request", "response"];

/**
 * True for a use of Express that may change every app, such as `express.response.json = wrap`,
 * `response.json = wrap` with an imported `response`, and `change(express)`.
 */
export function reachesEveryApp(identifier: ts.Identifier, symbol: ts.Symbol): boolean {
  const importedName = findImportedName(symbol);
  return importedName === undefined ? exposesSharedPart(identifier) : isShared(importedName);
}

/** The `response` in `import { response as r }`. Nothing for a name of Express as a whole. */
function findImportedName(symbol: ts.Symbol): string | undefined {
  const declaration = symbol.declarations?.[0];
  if (!declaration || !ts.isImportSpecifier(declaration)) return;
  const { text } = declaration.propertyName ?? declaration.name;
  return text === "default" ? undefined : text;
}

/** Decides for `express` itself. Code that gets all of it may change the shared parts. */
function exposesSharedPart(express: ts.Identifier): boolean {
  const { parent } = express;
  if (ts.isPropertyAccessExpression(parent)) return isShared(parent.name.text);
  if (ts.isElementAccessExpression(parent)) return mayBeShared(parent.argumentExpression);
  if (ts.isVariableDeclaration(parent) && ts.isObjectBindingPattern(parent.name)) {
    return parent.name.elements.some(
      ({ dotDotDotToken, propertyName, name }) =>
        dotDotDotToken !== undefined || mayBeShared(propertyName ?? name),
    );
  }
  const isCalled = ts.isCallExpression(parent) && parent.expression === express;
  return !isCalled;
}

/** Also true for a computed name, which may be any. */
function mayBeShared(name: ts.Node): boolean {
  return ts.isIdentifier(name) && !ts.isElementAccessExpression(name.parent)
    ? isShared(name.text)
    : !ts.isStringLiteralLike(name) || isShared(name.text);
}

function isShared(name: string): boolean {
  return SHARED_BY_ALL_APPS.includes(name);
}
