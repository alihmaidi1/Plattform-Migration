import { escapeUnsafe } from "./escape-unsafe.js";

/** Text for a comment. A file name can hold a line break, which would end the comment. */
export function writeComment(text: string): string {
  return escapeUnsafe(text);
}

/** A whole line with a comment. An empty one stays, so that paragraphs do not run together. */
export function writeCommentLine(text: string, indent: string): string {
  return `${`${indent}// ${writeComment(text)}`.trimEnd()}\n`;
}
