import type { Input } from "../../models/index.js";
import type { Names } from "./write-operand.js";

/** Writes the values of the path, and the body with known fields, as parameters of a method. */
export function writeParameters(inputs: readonly Input[], names: Names): string {
  return inputs
    .map((input) => {
      const type = input.record ? names.findRecord(input.record).model : "string";
      return `${type} ${names.findVariable(input)}`;
    })
    .join(", ");
}
