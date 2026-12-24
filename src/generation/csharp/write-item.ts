import type { NewItem, Operand } from "../../models/index.js";
import { writeFieldValue } from "./write-field-value.js";
import { type Names, writeOperand } from "./write-operand.js";

/** Writes what goes into a list: an item that has a name, or a new one such as `new Student { ... }`. */
export function writeItem(item: Operand | NewItem, indent: string, names: Names): string {
  if (item.kind !== "new-item") return writeOperand(item, names);
  const { model, properties } = names.findList(item.list);
  const inner = `${indent}    `;
  const lines = Object.entries(item.fields).map(([field, value]) => {
    const before = `${properties.get(field) ?? ""} = `;
    const can = item.list.fields.find(({ name }) => name === field)?.can ?? [];
    return `${inner}${before}${writeFieldValue(value, can, { indent: inner, before }, names)},\n`;
  });
  return `new ${model}\n${indent}{\n${lines.join("")}${indent}}`;
}
