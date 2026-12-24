import type { ValueKind } from "../../models/index.js";

/** The C# type that holds all these kinds of value. */
export function writeType(kinds: readonly ValueKind[]): string {
  const real = kinds.filter((kind) => kind !== "missing" && kind !== "null");
  const isOptional = real.length < kinds.length || kinds.includes("json");
  return `${findRealType(real)}${isOptional ? "?" : ""}`;
}

function findRealType(kinds: readonly ValueKind[]): string {
  const [kind, second] = kinds;
  if (second) return "object";
  if (kind === "text") return "string";
  return kind === "boolean" ? "bool" : "object";
}
