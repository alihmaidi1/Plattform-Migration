import ts from "typescript";

/** Every node that matches, in source order. */
export function findNodes(node: ts.Node, matches: (node: ts.Node) => boolean): ts.Node[] {
  const found = matches(node) ? [node] : [];
  // The braces matter: a returned value would stop forEachChild.
  ts.forEachChild(node, (child) => {
    found.push(...findNodes(child, matches));
  });
  return found;
}
