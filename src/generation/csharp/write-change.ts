import { findList, mayBeMissing, type Step } from "../../models/index.js";
import { writeFieldValue } from "./write-field-value.js";
import { writeItem } from "./write-item.js";
import { type Names, writeOperand } from "./write-operand.js";

export type Change = Extract<Step, { kind: "add" | "set" | "put" | "replace" | "run" }>;

/** Writes a step that changes a list or a counter as a C# statement. */
export function writeChange(step: Change, indent: string, names: Names): string {
  switch (step.kind) {
    case "add":
      return `${writeOperand(step.to, names)}.Add(${writeItem(step.item, indent, names)});`;
    case "set":
      return writeSet(step, indent, names);
    case "put": {
      const index = writeOperand(step.index, names);
      const item = writeItem(step.item, indent, names);
      return `${writeOperand(step.in, names)}.SetAt(${index}, ${item});`;
    }
    case "replace":
      return `${names.findList(step.list).place} = ${writeOperand(step.by, names)};`;
    case "run":
      return `${writeOperand(step.value, names)};`;
  }
}

function writeSet(
  { of, name, value, can }: Extract<Step, { kind: "set" }>,
  indent: string,
  names: Names,
): string {
  const list = findList(of);
  const property = list && names.findList(list).properties.get(name);
  if (!property) throw new Error(`There is no C# property for ${name}`);
  // Changing nothing fails in both languages, and `!` says that this is meant.
  const before = `${writeOperand(of, names)}${mayBeMissing(of) ? "!" : ""}.${property} = `;
  return `${before}${writeFieldValue(value, can, { indent, before }, names)};`;
}
