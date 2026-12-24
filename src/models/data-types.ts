export type JsonValue =
  null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

/**
 * What a value can be when the project runs. `texts` is a list of texts, `missing` is no value at
 * all, and `null` is the empty value that JSON knows. `object` is a list or a record that the
 * project builds itself. `json` is a value that the request sent as JSON: anything that JSON can
 * hold, or missing. `item` is a record with known fields, which a list of the project or the body of a
 * request holds, and `items` several of them.
 */
export type ValueKind =
  | "text"
  | "texts"
  | "missing"
  | "null"
  | "boolean"
  | "number"
  | "object"
  | "json"
  | "item"
  | "items";
