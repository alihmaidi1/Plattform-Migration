import ts from "typescript";

/**
 * The key of `name: value` and `"name": value`. Nothing for a computed one, or for `__proto__`,
 * which sets the prototype instead of a property.
 */
export function findPlainKey({ name }: ts.PropertyAssignment): string | undefined {
  if (!ts.isIdentifier(name) && !ts.isStringLiteral(name)) return;
  return name.text === "__proto__" ? undefined : name.text;
}
