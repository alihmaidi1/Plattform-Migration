import type { ValueKind } from "../../models/index.js";

/** The C# type that holds all these kinds of value. `model` is the class of an item. */
export function writeType(kinds: readonly ValueKind[], model = "object"): string {
  const real = kinds.filter((kind) => kind !== "missing" && kind !== "null");
  const isOptional = real.length < kinds.length || kinds.includes("json");
  return `${findRealType(real, model)}${isOptional ? "?" : ""}`;
}

function findRealType([kind, second]: readonly ValueKind[], model: string): string {
  const types: Partial<Record<ValueKind, string>> = {
    text: "string",
    boolean: "bool",
    number: "double",
    item: model,
    items: `List<${model}>`,
  };
  // Values of several types share only `object`.
  return (kind && !second ? types[kind] : undefined) ?? "object";
}
