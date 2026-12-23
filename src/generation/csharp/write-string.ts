// Control characters, and the other characters that end a line in C#.
const UNSAFE = /[\p{Cc}\u2028\u2029]/gu;

export function writeString(text: string): string {
  return `"${escapeUnsafe(text.replace(/["\\]/g, (character) => `\\${character}`))}"`;
}

/** Text for a comment. A file name can hold a line break, which would end the comment. */
export function writeComment(text: string): string {
  return escapeUnsafe(text);
}

function escapeUnsafe(text: string): string {
  // Not \x, which reads a varying number of digits.
  return text.replace(
    UNSAFE,
    (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
}
