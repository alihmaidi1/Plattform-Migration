// Control characters, and the other characters that end a line in C#.
const UNSAFE = /[\p{Cc}\u2028\u2029]/gu;

export function escapeUnsafe(text: string): string {
  // Not \x, which reads a varying number of digits.
  return text.replace(
    UNSAFE,
    (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
}
