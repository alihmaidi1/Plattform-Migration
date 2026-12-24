import type { JsonValue, ValueKind } from "./data-types.js";
import type { CounterModel, ListModel, RecordModel } from "./list.js";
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
  /**
   * The fields of the body, when the project uses nothing else of it and the type of each is certain.
   * Without them, the body can be anything that JSON can hold.
   */
  record?: RecordModel;
}

/** A parameter of a function, or a value that a `keep` step has stored. */
export interface NamedValue {
  kind: "named";
  name: string;
  can: readonly ValueKind[];
  /**
   * What it can be without the check that came before, when that check says more than `can` did. A
   * target with types has to change the type where the value is used.
   */
  declared?: readonly ValueKind[];
  /** Whether it can hold a number that is NaN. */
  mayBeNaN?: true;
  /** Every number that it can be. Missing when the request or a list decides that. */
  numbers?: readonly number[];
  /** What the item is, or each of the items: one of a list, or the body of a request. */
  record?: RecordModel | undefined;
}

/** A call of a function of the project: its result, or its answer when the function gives answers. */
export interface FunctionCall {
  kind: "call";
  function: FunctionModel;
  /** One for each parameter. */
  arguments: Value[];
}

/** One field of a value that the request sent as JSON. It is missing when the value has no such field. */
export interface Field {
  kind: "field";
  of: Operand;
  name: string;
  /** What happens when the value itself is missing or null: `body.name` fails, `body?.name` is missing. */
  withoutValue: "fails" | "missing";
}

/** One property of a record. Reading it fails when the record is missing, unless `withoutValue` says so. */
export interface Property {
  kind: "property";
  of: Operand;
  name: string;
  /** What the property can be when the record is there. */
  can: readonly ValueKind[];
  /** As in `NamedValue`. */
  declared?: readonly ValueKind[];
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

/** The item at a place, or missing when there is none. */
export interface ItemAt {
  kind: "at";
  in: Operand;
  index: Operand;
}

/**
 * Takes one item out of a list, and gives it, or missing when there was none. A negative place counts
 * from the end, so -1 takes the last item.
 */
export interface Take {
  kind: "take";
  in: Operand;
  index: Operand;
}

/** The number that a counter holds. */
export interface CounterValue {
  kind: "counter";
  counter: CounterModel;
}

/** Counts one up, and gives the number before or after that. */
export interface NextNumber {
  kind: "next";
  counter: CounterModel;
  gives: "before" | "after";
}

/** A number with a fixed one added, such as a new ID behind the last one. */
export interface Sum {
  kind: "sum";
  of: Operand;
  add: number;
}

/** A value that is known only when the project runs. */
export type Operand =
  | Input
  | NamedValue
  | FunctionCall
  | Field
  | Property
  | StoredList
  | Search
  | Count
  | Conversion
  | ItemAt
  | Take
  | CounterValue
  | NextNumber
  | Sum;

/** A new record for a list. A field whose value is missing is left out of the answer. */
export interface NewItem {
  kind: "new-item";
  list: ListModel;
  fields: Record<string, Value>;
}

export type Value =
  | Operand
  | NewItem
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
 * through those of a function with `return`. A function with `givesAnswers` ends with `respond`,
 * `answer` or `pass`.
 */
export type Step =
  /** The body is `nothing` for a response without one. */
  | { kind: "respond"; status: number | NamedValue; body: Value }
  /** Sends the answer of a function with `givesAnswers` that has no `pass`. */
  | { kind: "answer"; call: FunctionCall }
  | { kind: "return"; value: Value }
  /** Lets the request go on to whatever comes next. */
  | { kind: "pass" }
  /** Calls a function with `givesAnswers`. When it answers, that ends the route. The name is unique. */
  | { kind: "ask"; name: string; call: FunctionCall }
  /**
   * Works out a value once, at this place, and stores it. The name is unique in the route or
   * function: the second `error` is `error#2`.
   */
  | { kind: "keep"; name: string; value: Value }
  | { kind: "decide"; condition: Condition; then: Step[]; otherwise: Step[] }
  /** Puts an item at the end of a list. */
  | { kind: "add"; to: Operand; item: Operand | NewItem }
  /** Gives a property of an item another value. Fails when there is no item. */
  | { kind: "set"; of: Operand; name: string; value: Value; can: readonly ValueKind[] }
  /** Puts an item at a place where the list has one. A place of -1 changes nothing. */
  | { kind: "put"; in: Operand; index: Operand; item: Operand | NewItem }
  /** Gives the name of a list to another list. Whoever holds the old one keeps it. */
  | { kind: "replace"; list: ListModel; by: Operand }
  /** Works out a value only for what it changes. */
  | { kind: "run"; value: Operand };

/**
 * A function that computes a value or answers requests, and may change the lists of the project.
 * File and name together are unique.
 */
export interface FunctionModel {
  name: string;
  parameters: NamedValue[];
  steps: Step[];
  /** What the result can be. */
  result: readonly ValueKind[];
  /** What the item is that the result can be. */
  resultRecord?: RecordModel | undefined;
  /** The function gets the whole request next to its parameters, so its steps can hold an `Input`. */
  getsRequest?: true;
  /** The function answers the request or lets it go on, and has no result. */
  givesAnswers?: true;
  source: SourceLocation;
  /** The lines of the comments directly above the function. */
  comments: string[];
  /** The comments inside the function or behind it, which are not copied. */
  lostComments: SourceLocation[];
}
