import type { Input, JsonValue, Value, ValueKind } from "./behavior.js";

/** What a value of the request can be, by the part of the request that it comes from. */
const INPUT_KINDS: Readonly<Record<Input["from"], readonly ValueKind[]>> = {
  path: ["text"],
  query: ["text", "texts", "missing"],
  body: ["json"],
};

/** What a value can be when the project runs. */
export function findKinds(value: Value): readonly ValueKind[] {
  switch (value.kind) {
    case "input":
      return INPUT_KINDS[value.from];
    case "field":
      return ["json"];
    case "named":
      return value.can;
    case "call":
      return value.function.result;
    case "literal":
      return [findLiteralKind(value.value)];
    case "text":
      return ["text"];
    case "list":
    case "record":
      return ["object"];
    case "truth":
      return ["boolean"];
    case "nothing":
      return ["missing"];
  }
}

/** True when the value can be nothing else than these kinds. */
export function isOnly(value: Value, ...kinds: readonly ValueKind[]): boolean {
  return findKinds(value).every((kind) => kinds.includes(kind));
}

/** True when the value can be nothing else than what a request brings. */
export function isRequestLike(value: Value): boolean {
  return isOnly(value, "text", "texts", "missing", "json");
}

/** True when the value can be no value at all. */
export function mayBeMissing(value: Value): boolean {
  return findKinds(value).some((kind) => kind === "missing" || kind === "json");
}

function findLiteralKind(value: JsonValue): ValueKind {
  if (value === null) return "null";
  if (typeof value === "string") return "text";
  if (typeof value === "boolean") return "boolean";
  return typeof value === "number" ? "number" : "object";
}
