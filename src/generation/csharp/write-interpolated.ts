import { isOnly, type Operand } from "../../models/index.js";
import { mayBeJson, needsToText } from "../behavior/index.js";
import { type Names, writeOperand } from "./write-operand.js";
import { escapeString } from "./write-string.js";

/** Writes a text with values that are known later, such as `$"Hello, {name}!"`. */
export function writeInterpolated(parts: readonly (string | Operand)[], names: Names): string {
  const pieces = parts.map((part) => {
    if (typeof part === "string") return escapeString(part).replace(/[{}]/g, "$&$&");
    if (isOnly(part, "number")) return `{JsonNumbers.WriteNumber(${writeOperand(part, names)})}`;
    if (!needsToText(part)) return `{${writeOperand(part, names)}}`;
    return `{${writeOperand(part, names)}.${mayBeJson(part) ? "ToJsonText" : "ToText"}()}`;
  });
  return `$"${pieces.join("")}"`;
}
