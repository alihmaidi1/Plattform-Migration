import type { JsonValue, ValueKind } from "./data-types.js";
import type { ListModel } from "./list.js";
import type { SourceLocation } from "./source-location.js";

/**
 * A value that the request brings. One from the path is always text. One from the query is text,
 * a list of texts when the name is repeated, or missing. The body is one value as a whole.
 */
export interface Input {
  kind: "input";
  from: "path" | "query" | "body";
  /** Always `body` for the body. */
  name: string;
}

/** A parameter of a function, or a value that a `keep` step has stored. */
export interface NamedValue {
  kind: "named";
  name: string;
  can: readonly ValueKind[];
  /** The list whose items the value can be. */
  list?: ListModel | undefined;
}

/** The result of a function of the project. */
export interface FunctionCall {
  kind: "call";
  function: FunctionModel;
  /** One for each parameter. */
  arguments: (string | Operand)[];
}

/** One field of a value that the request sent as JSON. It is missing when the value has no such field. */
export interface Field {
  kind: "field";
  of: Operand;
  name: string;
  /** What happens when the value itself is missing or null: `body.name` fails, `body?.name` is missing. */
  withoutValue: "fails" | "missing";
}

/** One property of an item of a list. Reading it fails when the item is missing, unless `withoutValue` says so. */
export interface Property {
  kind: "property";
  of: Operand;
  name: string;
  /** What the property can be when the item is there. */
  can: readonly ValueKind[];
  withoutValue: "fails" | "missing";
}

/** A whole list that the project holds in memory. */
export interface StoredList {
  kind: "stored";
  list: ListModel;
}

/** Asks the items of a list in their order. */
export interface Search {
  kind: "search";
  /** The first item or missing, all items, the place of the first or -1, or whether there is one. */
  wanted: "first" | "all" | "position" | "any";
  in: Operand;
  /** The name of one item in the condition. */
  item: NamedValue;
  condition: Condition;
}

/** How many items there are. */
export interface Count {
  kind: "count";
  of: Operand;
}

/** The number that a text holds, or one that is no number (NaN). */
export interface Conversion {
  kind: "conversion";
  of: Operand;
  /** `whole` reads the complete text, and `start` the integer at its start, as in `12px`. */
  reads: "whole" | "start";
}

/** A value that is known only when the project runs. */
export type Operand =
  Input | NamedValue | FunctionCall | Field | Property | StoredList | Search | Count | Conversion;

export type Value =
  | Operand
  | { kind: "literal"; value: JsonValue }
  /** The parts joined into one text. */
  | { kind: "text"; parts: (string | Operand)[] }
  | { kind: "list"; items: Value[] }
  /** A field whose value is missing is left out of the answer. */
  | { kind: "record"; fields: Record<string, Value> }
  /** True or false. */
  | { kind: "truth"; condition: Condition }
  /** No value at all. Only a function gives it back. */
  | { kind: "nothing" };

export type Scalar = string | number | boolean;

export type Condition =
  /** Same type and same value. */
  | { kind: "equals"; input: Operand; to: Scalar | Operand }
  | { kind: "missing"; input: Operand }
  /** The empty value of JSON, not a missing one. */
  | { kind: "null"; input: Operand }
  /** Not missing, null, empty text, 0 or false. */
  | { kind: "filled"; input: Operand }
  /** A value of this type, so not a list and not missing. */
  | { kind: "typed"; input: Operand; as: "text" | "number" | "boolean" }
  /** For a number that is NaN, the answer of JavaScript for a text without a number. */
  | { kind: "no-number"; input: Operand }
  /** For an operand that is only ever true or false. */
  | { kind: "true"; input: Operand }
  | { kind: "not"; condition: Condition }
  | { kind: "all" | "any"; conditions: Condition[] };

/**
 * Steps run in order. Every way through the steps of a route ends with `respond`, and every way
 * through those of a function with `return`.
 */
export type Step =
  | { kind: "respond"; status: number; body: Value }
  | { kind: "return"; value: Value }
  /**
   * Works out a value once, at this place, and stores it. The name is unique in the route or
   * function: the second `error` is `error#2`.
   */
  | { kind: "keep"; name: string; value: Value }
  | { kind: "decide"; condition: Condition; then: Step[]; otherwise: Step[] };

/** A function that computes a value and changes nothing. File and name together are unique. */
export interface FunctionModel {
  name: string;
  parameters: NamedValue[];
  steps: Step[];
  /** What the result can be. */
  result: readonly ValueKind[];
  /** The list whose items the result can be. */
  resultList?: ListModel | undefined;
  source: SourceLocation;
  /** The lines of the comments directly above the function. */
  comments: string[];
  /** The comments inside the function or behind it, which are not copied. */
  lostComments: SourceLocation[];
}
