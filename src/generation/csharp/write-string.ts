import { escapeUnsafe } from "./escape-unsafe.js";

export function writeString(text: string): string {
  return `"${escapeString(text)}"`;
}

/** The text between the quotes of a C# string. */
export function escapeString(text: string): string {
  return escapeUnsafe(text.replace(/["\\]/g, (character) => `\\${character}`));
}
