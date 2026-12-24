import ts from "typescript";
import { findPlainKey } from "../syntax/index.js";

/** The parts of `name: value`, `"name": value` and `name`. Not those of `...rest`. */
export function findWrittenField(
  property: ts.ObjectLiteralElementLike,
): { name: string; value: ts.Expression } | undefined {
  if (ts.isShorthandPropertyAssignment(property)) {
    return property.objectAssignmentInitializer
      ? undefined
      : { name: property.name.text, value: property.name };
  }
  if (!ts.isPropertyAssignment(property)) return;
  const name = findPlainKey(property);
  return name === undefined ? undefined : { name, value: property.initializer };
}
