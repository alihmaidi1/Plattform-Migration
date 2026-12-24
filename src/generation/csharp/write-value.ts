import { isOperand, mayBeMissing, type Value } from "../../models/index.js";
import { expandLiteral } from "../behavior/index.js";
import { writeCondition } from "./write-condition.js";
import { canBeProperties, writePropertyName } from "./property-names.js";
import { type Names, writeOperand } from "./write-operand.js";
import { writeInterpolated } from "./write-interpolated.js";
import { writeNumber } from "./write-number.js";
import { writeString } from "./write-string.js";

const MAX_WIDTH = 100;
/** What can follow a value on its line: `,` or `);`. */
const LONGEST_END = ");";

/** Where a value starts. */
export interface Place {
  /** The spaces in front of its later lines. */
  indent: string;
  /** The code in front of the value on its first line. */
  before: string;
}

/** Writes a value as a C# expression. */
export function writeValue(value: Value, place: Place, names: Names): string {
  const expanded = expandLiteral(value);
  if (isOperand(expanded)) return writeOperand(expanded, names);
  switch (expanded.kind) {
    case "scalar":
      return writeScalar(expanded.value);
    case "text":
      return writeInterpolated(expanded.parts, names);
    case "list":
      return writeList(expanded.items, place, names);
    case "record":
      return writeRecord(expanded.fields, place.indent, names);
    case "truth":
      return writeCondition(expanded.condition, names);
    case "nothing":
      return "null";
    case "new-item":
      throw new Error("A new item was found outside a list");
  }
}

function writeScalar(value: string | number | boolean | null): string {
  if (typeof value === "string") return writeString(value);
  return typeof value === "number" ? writeNumber(value) : String(value);
}

function writeList(items: readonly Value[], { indent, before }: Place, names: Names): string {
  if (items.length === 0) return "new object?[] { }";
  if (!items.some(hasParts)) {
    const values = items.map((item) => writeValue(item, { indent, before: "" }, names));
    const line = `new object?[] { ${values.join(", ")} }`;
    if (`${indent}${before}${line}${LONGEST_END}`.length <= MAX_WIDTH) return line;
  }
  return writeBlock("new object?[]", indent, (inner) =>
    items.map((item) => writeValue(item, { indent: inner, before: "" }, names)),
  );
}

function hasParts(value: Value): boolean {
  const { kind } = expandLiteral(value);
  return kind === "list" || kind === "record";
}

function writeRecord(
  fields: Readonly<Record<string, Value>>,
  indent: string,
  names: Names,
): string {
  const { present, optional } = splitFields(fields);
  // JavaScript leaves a field without a value out of the JSON. C# would send null.
  const isLong = optional.length > 1;
  const inner = isLong ? `${indent}    ` : indent;
  const calls = optional
    .map(([name, value]) => {
      const code = writeValue(value, { indent: inner, before: "" }, names);
      return `${isLong ? `\n${inner}` : ""}.AddIfPresent(${writeString(name)}, ${code})`;
    })
    .join("");
  const asProperties = calls === "" && canBeProperties(Object.keys(fields));
  const start = asProperties ? "new" : "new Dictionary<string, object?>";
  if (present.length === 0) return `${start}${asProperties ? " { }" : "()"}${calls}`;
  const block = writeBlock(start, indent, (inner) =>
    present.map(([name, value]) => {
      const before = asProperties ? `${writePropertyName(name)} = ` : `[${writeString(name)}] = `;
      // A property of `new { }` takes its type from the value, and a plain null has none.
      const type = asProperties && isNull(value) ? "(object?)" : "";
      return `${before}${type}${writeValue(value, { indent: inner, before }, names)}`;
    }),
  );
  return `${block}${calls}`;
}

/** A value that can be missing is added on its own. */
function splitFields(fields: Readonly<Record<string, Value>>) {
  const entries = Object.entries(fields);
  return {
    present: entries.filter(([, value]) => !mayBeMissing(value)),
    optional: entries.filter(([, value]) => mayBeMissing(value)),
  };
}

function isNull(value: Value): boolean {
  return value.kind === "literal" && value.value === null;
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
