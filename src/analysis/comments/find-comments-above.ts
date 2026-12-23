import ts from "typescript";
import { withoutToolComments } from "./without-tool-comments.js";

const LINE_BREAK = /\r\n|[\n\r\u2028\u2029]/;

/** The lines of the comments directly above a statement, without `//`, `/*` and stars. */
export function findCommentsAbove(statement: ts.Statement): string[] {
  const { text } = statement.getSourceFile();
  const ranges = ts.getLeadingCommentRanges(text, statement.pos) ?? [];
  const attached = findAttached(text, ranges, statement.getStart());
  return withoutToolComments(text, attached).flatMap((range) => splitLines(text, range));
}

/** Leaves out comments that an empty line separates from the statement. */
function findAttached(text: string, ranges: readonly ts.CommentRange[], start: number) {
  const attached: ts.CommentRange[] = [];
  let next = start;
  for (const range of ranges.toReversed()) {
    if (text.slice(range.end, next).split(LINE_BREAK).length > 2) break;
    attached.unshift(range);
    next = range.pos;
  }
  return attached;
}

function splitLines(text: string, { kind, pos, end }: ts.CommentRange): string[] {
  if (kind === ts.SyntaxKind.SingleLineCommentTrivia) {
    return [cleanLine(text.slice(pos, end).replace(/^\/+ ?/, ""))];
  }
  const lines = text
    .slice(pos + 2, end - 2)
    .split(LINE_BREAK)
    .map((line) => cleanLine(line.replace(/^\s*(?:\*+ ?)?/, "")));
  const isText = (line: string) => line !== "";
  return lines.slice(lines.findIndex(isText), lines.findLastIndex(isText) + 1);
}

function cleanLine(line: string): string {
  return line.replaceAll("\t", "    ").trimEnd();
}
