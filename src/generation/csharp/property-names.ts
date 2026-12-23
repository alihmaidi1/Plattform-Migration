import { KEYWORDS } from "./keywords.js";

const PLAIN_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * True when all keys of a JSON object can be the properties of one `new { }`. Keys that differ
 * only in case compile, but ASP.NET Core then fails to write the JSON.
 */
export function canBeProperties(keys: readonly string[]): boolean {
  const distinct = new Set(keys.map((key) => key.toLowerCase()));
  return distinct.size === keys.length && keys.every((key) => PLAIN_NAME.test(key));
}

export function writePropertyName(key: string): string {
  return KEYWORDS.has(key) ? `@${key}` : key;
}
