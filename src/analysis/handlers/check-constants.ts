import ts from "typescript";
import { type Problem, reportStatement } from "../problems/index.js";
import { isConst } from "./find-constant.js";
import { findInputSource, findTakenInput } from "./find-input.js";
import type { HandlerScope } from "./handler-scope.js";
import { readCondition } from "./read-condition.js";
import { readValue } from "./read-value.js";

/**
 * Finds the first declaration that is not a `const` with a supported value. The others add no
 * step: whoever reads the name reads the value behind it.
 */
export function checkConstants(
  { declarationList }: ts.VariableStatement,
  scope: HandlerScope,
): Problem | undefined {
  const unsupported = declarationList.declarations.find(
    (declaration) => !isConst(declaration) || !isReadable(declaration, scope),
  );
  return unsupported && reportStatement(unsupported);
}

function isReadable({ name, initializer }: ts.VariableDeclaration, scope: HandlerScope): boolean {
  if (!initializer) return false;
  if (ts.isObjectBindingPattern(name)) {
    // const {} = audit(req); takes no name, but still makes the call.
    if (findInputSource(initializer, scope) === undefined) return false;
    return name.elements.every((element) => findTakenInput(element, scope) !== undefined);
  }
  if (!ts.isIdentifier(name)) return false;
  return (
    findInputSource(initializer, scope) !== undefined ||
    readValue(initializer, scope).ok ||
    readCondition(initializer, scope).ok
  );
}
