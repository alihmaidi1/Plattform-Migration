import ts from "typescript";

/** Comments for tools of the source project mean nothing in C#. */
const TOOL_COMMENT = /^(?:\/\/|\/\*)[\s*]*(?:@ts-|eslint-|prettier-ignore|biome-ignore)/;

/** The comments between a position and the next code. */
export function findCommentsAt(text: string, position: number): ts.CommentRange[] {
  // The compiler gives those on the same line and those on later lines separately.
  const ranges = [
    ...(ts.getTrailingCommentRanges(text, position) ?? []),
    ...(ts.getLeadingCommentRanges(text, position) ?? []),
  ];
  return withoutToolComments(text, ranges);
}

export function withoutToolComments(
  text: string,
  ranges: readonly ts.CommentRange[],
): ts.CommentRange[] {
  return ranges.filter(({ pos, end }) => !TOOL_COMMENT.test(text.slice(pos, end)));
}
