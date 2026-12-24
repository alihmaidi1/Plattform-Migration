export type JsonValue =
  null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

/**
 * A value that the request brings. One from the path is always text. One from the query is text,
 * a list of texts when the name is repeated, or missing.
 */
export interface Input {
  kind: "input";
  from: "path" | "query";
  name: string;
}

export type Value =
  | Input
  | { kind: "literal"; value: JsonValue }
  /** The parts joined into one text. */
  | { kind: "text"; parts: (string | Input)[] }
  | { kind: "list"; items: Value[] }
  /** A field whose value is missing is left out of the answer. */
  | { kind: "record"; fields: Record<string, Value> };

export type Condition =
  /** Same type and same value. */
  | { kind: "equals"; input: Input; to: string | Input }
  | { kind: "missing"; input: Input }
  /** Neither missing nor empty text. */
  | { kind: "filled"; input: Input }
  /** One text, not a list and not missing. */
  | { kind: "single"; input: Input }
  | { kind: "not"; condition: Condition }
  | { kind: "all" | "any"; conditions: Condition[] };

/** Steps run in order, and `respond` ends them. Every way through the steps of a route responds. */
export type Step =
  | { kind: "respond"; status: number; body: Value }
  | { kind: "decide"; condition: Condition; then: Step[]; otherwise: Step[] };
