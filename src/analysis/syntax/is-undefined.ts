import type ts from "typescript";
import { isGlobal } from "./is-global.js";

/** True for the `undefined` of JavaScript, not for a variable of that name. */
export function isUndefined(node: ts.Expression, checker: ts.TypeChecker): boolean {
  return isGlobal(node, "undefined", checker);
}
