import {
  type Field,
  findKinds,
  findRecord,
  isOnly,
  isRequestLike,
  type Operand,
} from "../../models/index.js";

/**
 * One field of a JSON value of the request or of a record with known fields, or the length of a list. Nothing
 * when Express may read something else.
 */
export function findMember(
  of: Operand,
  name: string,
  withoutValue: Field["withoutValue"] = "fails",
): Operand | undefined {
  if (isOnly(of, "items")) return name === "length" ? { kind: "count", of } : undefined;
  if (isOnly(of, "item", "missing") && findKinds(of).includes("item")) {
    const field = findRecord(of)?.fields.find((known) => known.name === name);
    return field && { kind: "property", of, name, can: field.can, withoutValue };
  }
  if (!isRequestLike(of) || !findKinds(of).includes("json")) return;
  // Every object has `toString`, and a number reads an item of a list or a letter of a text.
  return name in {} || /^\d+$/.test(name) ? undefined : { kind: "field", of, name, withoutValue };
}
