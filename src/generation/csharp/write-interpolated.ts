import type { Operand } from "../../models/index.js";
import { needsToText } from "../behavior/index.js";
import { type Names, writeOperand } from "./write-operand.js";
import { escapeString } from "./write-string.js";

/** Writes a text with values that are known later, such as `$"Hello, {name}!"`. */
export function writeInterpolated(parts: readonly (string | Operand)[], names: Names): string {
  const pieces = parts.map((part) => {
    if (typeof part === "string") return escapeString(part).replace(/[{}]/g, "$&$&");
    return `{${writeOperand(part, names)}${needsToText(part) ? ".ToText()" : ""}}`;
  });
  return `$"${pieces.join("")}"`;
}
