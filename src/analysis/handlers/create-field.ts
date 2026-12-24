import { type Field, findKinds, isRequestLike, type Operand } from "../../models/index.js";

/** One field of a JSON value of the request. Nothing when Express may read something else. */
export function createField(
  of: Operand,
  name: string,
  withoutValue: Field["withoutValue"] = "fails",
): Field | undefined {
  if (!isRequestLike(of) || !findKinds(of).includes("json")) return;
  // Every object has `toString`, and a number reads an item of a list or a letter of a text.
  return name in {} || /^\d+$/.test(name) ? undefined : { kind: "field", of, name, withoutValue };
}
