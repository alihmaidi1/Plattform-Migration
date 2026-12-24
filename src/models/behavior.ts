import type { SourceLocation } from "./source-location.js";

export type JsonValue =
  null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

/**
 * What a value can be when the project runs. `texts` is a list of texts, `missing` is no value at
 * all, and `null` is the empty value that JSON knows. `object` is a list or a record that the
 * project builds itself. `json` is a value that the request sent as JSON: anything that JSON can
 * hold, or missing.
 */
export type ValueKind =
  "text" | "texts" | "missing" | "null" | "boolean" | "number" | "object" | "json";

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

/** A value that is known only when the project runs. */
export type Operand = Input | NamedValue | FunctionCall | Field;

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
  source: SourceLocation;
  /** The lines of the comments directly above the function. */
  comments: string[];
  /** The comments inside the function or behind it, which are not copied. */
  lostComments: SourceLocation[];
}
