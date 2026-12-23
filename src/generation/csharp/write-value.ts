import type { JsonValue } from "../../models/index.js";
import { KEYWORDS } from "./keywords.js";
import { writeString } from "./write-string.js";

const PLAIN_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
const MAX_WIDTH = 100;
/** What can follow a value on its line: `,` or `);`. */
const LONGEST_END = ");";
const INT_MAX = 2 ** 31 - 1;
const INT_MIN = -(2 ** 31);

/**
 * Writes a JSON value as a C# expression. Later lines start with the given indent.
 * `before` is the code in front of the value on its first line.
 */
export function writeValue(value: JsonValue, indent: string, before = ""): string {
  if (value === null) return "null";
  if (typeof value === "string") return writeString(value);
  if (typeof value === "number") return writeNumber(value);
  if (typeof value === "boolean") return String(value);
  return Array.isArray(value) ? writeArray(value, indent, before) : writeObject(value, indent);
}

function writeNumber(value: number): string {
  if (!Number.isSafeInteger(value)) return `${String(value)}d`;
  return value >= INT_MIN && value <= INT_MAX ? String(value) : `${String(value)}L`;
}

function writeArray(items: readonly JsonValue[], indent: string, before: string): string {
  if (items.length === 0) return "new object?[] { }";
  if (items.every((item) => item === null || typeof item !== "object")) {
    const values = items.map((item) => writeValue(item, indent));
    const line = `new object?[] { ${values.join(", ")} }`;
    if (`${indent}${before}${line}${LONGEST_END}`.length <= MAX_WIDTH) return line;
  }
  return writeBlock("new object?[]", indent, (inner) =>
    items.map((item) => writeValue(item, inner)),
  );
}

function writeObject(object: Record<string, JsonValue>, indent: string): string {
  const entries = Object.entries(object);
  if (entries.length === 0) return "new { }";
  if (!canBeProperties(Object.keys(object))) {
    return writeBlock("new Dictionary<string, object?>", indent, (inner) =>
      entries.map(([key, value]) => {
        const start = `[${writeString(key)}] = `;
        return `${start}${writeValue(value, inner, start)}`;
      }),
    );
  }
  return writeBlock("new", indent, (inner) =>
    entries.map(([key, value]) => {
      const start = `${writeName(key)} = `;
      return `${start}${writeProperty(value, inner, start)}`;
    }),
  );
}

/** Keys that differ only in case compile, but ASP.NET Core then fails to write the JSON. */
function canBeProperties(keys: readonly string[]): boolean {
  const distinct = new Set(keys.map((key) => key.toLowerCase()));
  return distinct.size === keys.length && keys.every((key) => PLAIN_NAME.test(key));
}

function writeName(key: string): string {
  return KEYWORDS.has(key) ? `@${key}` : key;
}

/** A property of `new { }` takes its type from the value, and a plain null has none. */
function writeProperty(value: JsonValue, indent: string, before: string): string {
  return value === null ? "(object?)null" : writeValue(value, indent, before);
}

function writeBlock(start: string, indent: string, writeItems: (inner: string) => string[]) {
  const inner = `${indent}    `;
  const lines = writeItems(inner).map((item) => `${inner}${item},\n`);
  return `${start}\n${indent}{\n${lines.join("")}${indent}}`;
}
