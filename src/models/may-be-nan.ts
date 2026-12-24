import type { Step, Value } from "./behavior.js";
import { findRecord } from "./value-kinds.js";

/**
 * True when the value can be NaN, which does not equal itself in JavaScript. It comes only from a
 * text that is no number. JSON, counts and new IDs never hold it.
 */
export function mayBeNaN(value: Value): boolean {
  if (value.kind === "conversion") return true;
  if (value.kind === "sum") return mayBeNaN(value.of);
  if (value.kind === "named") return value.mayBeNaN ?? false;
  if (value.kind === "call") return givesNaN(value.function.steps);
  if (value.kind !== "property") return false;
  const field = findRecord(value.of)?.fields.find(({ name }) => name === value.name);
  return field?.mayBeNaN ?? false;
}

function givesNaN(steps: readonly Step[]): boolean {
  return steps.some((step) => {
    if (step.kind === "decide") return givesNaN([...step.then, ...step.otherwise]);
    return step.kind === "return" && mayBeNaN(step.value);
  });
}
