import ts from "typescript";

/** True when working out the value does something, such as `connect()`, and not only gives a value. */
export function runsCode(node: ts.Node): boolean {
  if (ts.isFunctionLike(node)) return false;
  if (ts.isClassLike(node)) return runsWithClass(node);
  if (ts.isCallExpression(node) || ts.isNewExpression(node) || ts.isAwaitExpression(node)) {
    return true;
  }
  if (ts.isTaggedTemplateExpression(node)) return true;
  return ts.forEachChild(node, (child) => runsCode(child) || undefined) ?? false;
}

/** Static members and decorators run with the class itself, and the others with each object. */
function runsWithClass(node: ts.ClassLikeDeclaration): boolean {
  if (node.heritageClauses?.some(runsCode) || hasDecorators(node)) return true;
  return node.members.some((member) => {
    if (ts.isClassStaticBlockDeclaration(member) || hasDecorators(member)) return true;
    const { initializer } = ts.isPropertyDeclaration(member) ? member : {};
    return initializer !== undefined && isStatic(member) && runsCode(initializer);
  });
}

function isStatic(member: ts.ClassElement): boolean {
  const modifiers = ts.canHaveModifiers(member) ? ts.getModifiers(member) : undefined;
  return modifiers?.some(({ kind }) => kind === ts.SyntaxKind.StaticKeyword) ?? false;
}

function hasDecorators(node: ts.Node): boolean {
  return ts.canHaveDecorators(node) && ts.getDecorators(node) !== undefined;
}
