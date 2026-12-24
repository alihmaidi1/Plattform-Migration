import type { Input } from "../../models/index.js";
import { escapeString } from "./write-string.js";
import type { WriteInput } from "./write-input.js";

/** Writes a text with values of the request, such as `$"Hello, {name}!"`. */
export function writeInterpolated(
  parts: readonly (string | Input)[],
  writeInput: WriteInput,
): string {
  const pieces = parts.map((part) => {
    if (typeof part === "string") return escapeString(part).replace(/[{}]/g, "$&$&");
    // A query value may be missing or a list, which JavaScript and C# write differently.
    return part.from === "query" ? `{${writeInput(part)}.ToText()}` : `{${writeInput(part)}}`;
  });
  return `$"${pieces.join("")}"`;
}
