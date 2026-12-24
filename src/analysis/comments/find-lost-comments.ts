import ts from "typescript";
import { withoutToolComments } from "./without-tool-comments.js";

/**
 * The positions of the comments inside a route or function, and of those behind it on the same
 * line. The code is the statement itself or a part of it.
 */
export function findLostComments(code: ts.Node, statement: ts.Statement): number[] {
  const { text } = statement.getSourceFile();
  // The comments before the first token stand above the code.
  const [, ...tokens] = findTokens(code);
  const inside = tokens.flatMap((token) => findCommentsAt(text, token.pos));
  // In a chain, the end of the statement belongs to another call.
  const ends = new Set([code.end, code.parent === statement ? statement.end : code.end]);
  const behind = [...ends].flatMap((end) => ts.getTrailingCommentRanges(text, end) ?? []);
  return withoutToolComments(text, [...inside, ...behind]).map(({ pos }) => pos);
}

/** The comments between a position and the next code. */
function findCommentsAt(text: string, position: number): ts.CommentRange[] {
  // The compiler gives those on the same line and those on later lines separately.
  return [
    ...(ts.getTrailingCommentRanges(text, position) ?? []),
    ...(ts.getLeadingCommentRanges(text, position) ?? []),
  ];
}

/** Every word and sign of the code. Each one starts where the one before it ends. */
function findTokens(node: ts.Node): ts.Node[] {
  // The compiler also gives documentation comments as children.
  const children = node.getChildren().filter((child) => !ts.isJSDoc(child));
  // An empty list, such as the items of `[]`, holds no token.
  if (children.length === 0) return node.kind === ts.SyntaxKind.SyntaxList ? [] : [node];
  return children.flatMap(findTokens);
}
