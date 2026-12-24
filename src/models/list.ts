import type { JsonValue, ValueKind } from "./data-types.js";
import type { SourceLocation } from "./source-location.js";

/** The fields of one kind of record. File and name together are unique. */
export interface RecordModel {
  name: string;
  fields: RecordField[];
  source: SourceLocation;
}

/** A list of records that the project holds in memory. */
export interface ListModel extends RecordModel {
  /** The name of the type that the source gives to one item, such as `Student`. */
  itemName: string | undefined;
  /** The items at the start of the project. */
  items: Record<string, JsonValue>[];
  /** The lines of the comments directly above the list. */
  comments: string[];
  /** The comments inside the list or behind it, which are not copied. */
  lostComments: SourceLocation[];
}

/** A number that the project counts up, such as the next free ID. File and name together are unique. */
export interface CounterModel extends Pick<
  ListModel,
  "name" | "source" | "comments" | "lostComments"
> {
  /** The number at the start of the project. */
  start: number;
}

export interface RecordField {
  name: string;
  /** What the field can be. `missing` when a record does not have it. */
  can: readonly ValueKind[];
  mayBeNaN?: true;
}
