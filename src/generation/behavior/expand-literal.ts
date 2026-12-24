import type { JsonValue, Value } from "../../models/index.js";

type JsonScalar = Exclude<JsonValue, object> | null;

/** A value whose lists and records are never hidden in a literal. */
export type ExpandedValue =
  Exclude<Value, { kind: "literal" }> | { kind: "scalar"; value: JsonScalar };

/** Opens one level of a literal, so that static and other values are written by the same code. */
export function expandLiteral(value: Value): ExpandedValue {
  if (value.kind !== "literal") return value;
  const { value: json } = value;
  if (json === null || typeof json !== "object") return { kind: "scalar", value: json };
  if (Array.isArray(json)) return { kind: "list", items: json.map(toLiteral) };
  const fields = Object.entries(json).map(([name, item]) => [name, toLiteral(item)] as const);
  return { kind: "record", fields: Object.fromEntries(fields) };
}

function toLiteral(value: JsonValue): Value {
  return { kind: "literal", value };
}
