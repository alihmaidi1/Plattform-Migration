import type { ListModel, RecordModel } from "./list.js";
import type { Input, Operand, Property, Search, Value } from "./behavior.js";
import type { JsonValue, ValueKind } from "./data-types.js";

/** What a value of the request can be, by the part of the request that it comes from. */
const INPUT_KINDS: Readonly<Record<Input["from"], readonly ValueKind[]>> = {
  path: ["text"],
  query: ["text", "texts", "missing"],
  body: ["json"],
};

const SEARCH_KINDS: Readonly<Record<Search["wanted"], readonly ValueKind[]>> = {
  first: ["item", "missing"],
  all: ["items"],
  position: ["number"],
  any: ["boolean"],
};

const OPERANDS: ReadonlySet<string> = new Set<Operand["kind"]>([
  "input",
  "named",
  "call",
  "field",
  "property",
  "stored",
  "search",
  "count",
  "conversion",
  "at",
  "take",
  "counter",
  "next",
  "sum",
]);

/** What a value can be when the project runs. */
export function findKinds(value: Value): readonly ValueKind[] {
  if (isOperand(value)) return findOperandKinds(value);
  switch (value.kind) {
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
    case "new-item":
      return ["item"];
  }
}

/** True for a value that is known only when the project runs. */
export function isOperand(value: { kind: string }): value is Operand {
  return OPERANDS.has(value.kind);
}

function findOperandKinds(value: Operand): readonly ValueKind[] {
  switch (value.kind) {
    case "input":
      return findInputKinds(value);
    case "field":
      return ["json"];
    case "property":
      return findPropertyKinds(value);
    case "stored":
      return ["items"];
    case "search":
      return SEARCH_KINDS[value.wanted];
    case "count":
    case "conversion":
    case "counter":
    case "next":
    case "sum":
      return ["number"];
    case "at":
    case "take":
      return ["item", "missing"];
    case "named":
      return value.can;
    case "call":
      return value.function.result;
  }
}

/** A body is a record as soon as its fields are known. */
function findInputKinds({ from, record }: Input): readonly ValueKind[] {
  return record ? ["item"] : INPUT_KINDS[from];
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

/** `student?.name` is also missing when there is no student. */
function findPropertyKinds({ of, can, withoutValue }: Property): readonly ValueKind[] {
  const isMissing = withoutValue === "missing" && mayBeMissing(of);
  return isMissing ? [...new Set<ValueKind>([...can, "missing"])] : can;
}

/** The list whose items the value is or holds. Nothing for the body of a request. */
export function findList(value: Value): ListModel | undefined {
  const record = findRecord(value);
  return record && isList(record) ? record : undefined;
}

function isList(record: RecordModel): record is ListModel {
  return "items" in record;
}

/** The fields of the item that the value is, or of each of its items. */
export function findRecord(value: Value): RecordModel | undefined {
  if (value.kind === "stored" || value.kind === "new-item") return value.list;
  if (value.kind === "named" || value.kind === "input") return value.record;
  if (value.kind === "at" || value.kind === "take") return findRecord(value.in);
  if (value.kind === "call") return value.function.resultRecord;
  const givesItems = value.kind === "search" && ["first", "all"].includes(value.wanted);
  return givesItems ? findRecord(value.in) : undefined;
}

export function findLiteralKind(value: JsonValue): ValueKind {
  if (value === null) return "null";
  if (typeof value === "string") return "text";
  if (typeof value === "boolean") return "boolean";
  return typeof value === "number" ? "number" : "object";
}
