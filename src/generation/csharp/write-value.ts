import type { JsonValue } from "../../models/index.js";
import { canBeProperties, writePropertyName } from "./property-names.js";
import { writeNumber } from "./write-number.js";
import { writeString } from "./write-string.js";

const MAX_WIDTH = 100;
/** What can follow a value on its line: `,` or `);`. */
const LONGEST_END = ");";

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
  if (canBeProperties(Object.keys(object))) {
    return writeBlock("new", indent, (inner) =>
      entries.map(([key, value]) => writeProperty(key, value, inner)),
    );
  }
  return writeBlock("new Dictionary<string, object?>", indent, (inner) =>
    entries.map(([key, value]) => writeDictionaryEntry(key, value, inner)),
  );
}

function writeProperty(key: string, value: JsonValue, indent: string): string {
  const start = `${writePropertyName(key)} = `;
  // A property of `new { }` takes its type from the value, and a plain null has none.
  return `${start}${value === null ? "(object?)null" : writeValue(value, indent, start)}`;
}

function writeDictionaryEntry(key: string, value: JsonValue, indent: string): string {
  const start = `[${writeString(key)}] = `;
  return `${start}${writeValue(value, indent, start)}`;
}

/** Puts each item on its own line between braces. The items start with the inner indent. */
function writeBlock(
  start: string,
  indent: string,
  writeItems: (inner: string) => string[],
): string {
  const inner = `${indent}    `;
  const lines = writeItems(inner).map((item) => `${inner}${item},\n`);
  return `${start}\n${indent}{\n${lines.join("")}${indent}}`;
}
