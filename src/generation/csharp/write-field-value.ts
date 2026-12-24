import { isOperand, type Value, type ValueKind } from "../../models/index.js";
import { writeDouble } from "./write-number.js";
import { type Names, writeWithDouble } from "./write-operand.js";
import { writeType } from "./write-type.js";
import { type Place, writeValue } from "./write-value.js";

/** Writes a value for a property of an item, whose type follows from everything that it can be. */
export function writeFieldValue(
  value: Value,
  can: readonly ValueKind[],
  place: Place,
  names: Names,
): string {
  if (!writeType(can).startsWith("object")) return writeValue(value, place, names);
  // An int inside an `object` equals no double, which all numbers of a request are.
  if (isOperand(value)) return writeWithDouble(value, names);
  if (value.kind !== "literal") return writeValue(value, place, names);
  if (typeof value.value === "number") return writeDouble(value.value);
  // JSON keeps null apart from a missing value.
  const isJsonNull = value.value === null && can.includes("json");
  return isJsonNull ? "JsonValues.JsonNull" : writeValue(value, place, names);
}
