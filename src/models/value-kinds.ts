import type { JsonValue, Value, ValueKind } from "./behavior.js";

/** What a value of the request can be. */
export const REQUEST_KINDS: readonly ValueKind[] = ["text", "texts", "missing"];

/** What a value can be when the project runs. */
export function findKinds(value: Value): readonly ValueKind[] {
  switch (value.kind) {
    case "input":
      return value.from === "path" ? ["text"] : REQUEST_KINDS;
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
  return isOnly(value, ...REQUEST_KINDS);
}

function findLiteralKind(value: JsonValue): ValueKind {
  if (value === null) return "null";
  if (typeof value === "string") return "text";
  if (typeof value === "boolean") return "boolean";
  return typeof value === "number" ? "number" : "object";
}
