import type ts from "typescript";

/** Comments for tools of the source project mean nothing in C#. */
const TOOL_COMMENT = /^(?:\/\/|\/\*)[\s*]*(?:@ts-|eslint-|prettier-ignore|biome-ignore)/;

export function withoutToolComments(
  text: string,
  ranges: readonly ts.CommentRange[],
): ts.CommentRange[] {
  return ranges.filter(({ pos, end }) => !TOOL_COMMENT.test(text.slice(pos, end)));
}
