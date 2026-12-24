import ts from "typescript";

/** True for `name`, not for `{ name }`, `name = 1` or `...names`. */
export function isPlainParameter(parameter: ts.ParameterDeclaration): boolean {
  const { name, initializer, dotDotDotToken } = parameter;
  return ts.isIdentifier(name) && name.text !== "this" && !initializer && !dotDotDotToken;
}
