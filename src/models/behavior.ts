import type { SourceLocation } from "./source-location.js";

export type JsonValue =
  null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

/**
 * What a value can be when the project runs. `texts` is a list of texts, `missing` is no value at
 * all, and `null` is the empty value that JSON knows. `object` is a list or a record.
 */
export type ValueKind = "text" | "texts" | "missing" | "null" | "boolean" | "number" | "object";

/**
 * A value that the request brings. One from the path is always text. One from the query is text,
 * a list of texts when the name is repeated, or missing.
 */
export interface Input {
  kind: "input";
  from: "path" | "query";
  name: string;
}

/** A parameter of a function, or a result that a `keep` step has stored. */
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

/** A value that is known only when the project runs. */
export type Operand = Input | NamedValue | FunctionCall;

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

export type Condition =
  /** Same type and same value. */
  | { kind: "equals"; input: Operand; to: string | Operand }
  | { kind: "missing"; input: Operand }
  /** The empty value of JSON, not a missing one. */
  | { kind: "null"; input: Operand }
  /** Neither missing nor null nor empty text. */
  | { kind: "filled"; input: Operand }
  /** One text, not a list and not missing. */
  | { kind: "single"; input: Operand }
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
   * Calls a function once and stores the result. The name is unique in the route or
   * function: the second `error` is `error#2`.
   */
  | { kind: "keep"; name: string; value: FunctionCall }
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
