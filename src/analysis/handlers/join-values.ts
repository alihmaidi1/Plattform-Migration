import {
  isOnly,
  isOperand,
  isRequestLike,
  type JsonValue,
  type Operand,
  type Value,
} from "../../models/index.js";

type TextPart = string | Operand;

/** A list. It is a literal itself when all its items are. */
export function joinItems(items: readonly Value[]): Value {
  const literals = findLiterals(items);
  return literals ? { kind: "literal", value: literals } : { kind: "list", items: [...items] };
}

/** A record. A repeated name keeps the last value, as in JavaScript. */
export function joinFields(entries: readonly (readonly [string, Value])[]): Value {
  const fields = Object.fromEntries(entries);
  const names = Object.keys(fields);
  const literals = findLiterals(Object.values(fields));
  if (!literals) return { kind: "record", fields };
  return {
    kind: "literal",
    value: Object.fromEntries(literals.map((value, index) => [names[index] ?? "", value])),
  };
}

/** One text of parts that follow each other. */
export function joinText(parts: readonly TextPart[]): Value {
  const joined: TextPart[] = [];
  for (const part of parts) {
    const last = joined.at(-1);
    if (typeof part === "string" && typeof last === "string") joined.splice(-1, 1, last + part);
    else if (part !== "") joined.push(part);
  }
  return joined.every((part) => typeof part === "string")
    ? { kind: "literal", value: joined.join("") }
    : { kind: "text", parts: joined };
}

/** What a value adds to a text. Nothing for one that has no fixed text form, such as an object. */
export function findTextParts(value: Value): readonly TextPart[] | undefined {
  if (isOperand(value)) {
    return isRequestLike(value) || isOnly(value, "number") ? [value] : undefined;
  }
  switch (value.kind) {
    case "text":
      return value.parts;
    case "literal":
      return typeof value.value === "object" && value.value !== null
        ? undefined
        : [String(value.value)];
    case "list":
    case "record":
    case "truth":
    case "nothing":
    case "new-item":
      return;
  }
}

function findLiterals(values: readonly Value[]): JsonValue[] | undefined {
  const literals = values.flatMap((value) => (value.kind === "literal" ? [value.value] : []));
  return literals.length === values.length ? literals : undefined;
}
