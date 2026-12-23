import { escapeUnsafe } from "./escape-unsafe.js";

export function writeString(text: string): string {
  return `"${escapeUnsafe(text.replace(/["\\]/g, (character) => `\\${character}`))}"`;
}
