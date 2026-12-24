import ts from "typescript";
import { findKinds, findList, mayFail, type Step, type Value } from "../../models/index.js";
import { failure, type Result, success } from "../problems/index.js";
import { findMember } from "./find-member.js";
import { isConst } from "./find-constant.js";
import { findInputSource, findTakenInput, findTakenName } from "./find-input.js";
import type { FunctionScope } from "./function-scope.js";
import { nameKeptValue } from "./name-kept-value.js";
import { reportCode } from "./report-code.js";
import { readCondition } from "./read-condition.js";
import { readOperand } from "./read-operand.js";
import { readValue } from "./read-value.js";

/**
 * Reads constants. The result of a function or a search, a field and anything else that can fail
 * get a step that stores them, so that they are worked out at their place. The others add none:
 * whoever reads the name reads the value behind it.
 */
export function readConstants(
  { declarationList }: ts.VariableStatement,
  scope: FunctionScope,
): Result<Step[]> {
  const steps: Step[] = [];
  for (const declaration of declarationList.declarations) {
    const found = isConst(declaration)
      ? readDeclaration(declaration, scope)
      : failure(reportCode(declaration, scope));
    if (!found.ok) return found;
    steps.push(...found.value);
  }
  return success(steps);
}

function readDeclaration(
  declaration: ts.VariableDeclaration,
  scope: FunctionScope,
): Result<Step[]> {
  const { name, initializer } = declaration;
  const unsupported = failure(reportCode(declaration, scope));
  if (!initializer) return unsupported;
  const hasInputs = findInputSource(initializer, scope) !== undefined;
  if (ts.isObjectBindingPattern(name)) {
    if (!hasInputs) return readFields(name, initializer, scope);
    return name.elements.every((element) => findTakenInput(element, scope))
      ? success([])
      : unsupported;
  }
  if (!ts.isIdentifier(name)) return unsupported;
  return hasInputs ? success([]) : readNamed(declaration, initializer, scope);
}

/** Reads `const { name, email: address } = req.body`. */
function readFields(
  { elements, parent }: ts.ObjectBindingPattern,
  initializer: ts.Expression,
  scope: FunctionScope,
): Result<Step[]> {
  const unsupported = failure(reportCode(parent, scope));
  const target = readOperand(initializer, scope);
  if (target && !target.ok) return target;
  // Without a name, the source would still fail for a missing value. A call would run repeatedly.
  if (!target || target.value.kind === "call" || elements.length === 0) return unsupported;
  const steps: Step[] = [];
  for (const element of elements) {
    const taken = findTakenName(element);
    const field = taken === undefined ? undefined : findMember(target.value, taken);
    if (!field) return unsupported;
    steps.push(keep(element, field, scope));
  }
  return success(steps);
}

/** Reads `const name = value`. */
function readNamed(
  declaration: ts.VariableDeclaration,
  initializer: ts.Expression,
  scope: FunctionScope,
): Result<Step[]> {
  const operand = readOperand(initializer, scope);
  if (operand && !operand.ok) return operand;
  const value = operand ?? readValue(initializer, scope);
  if (value.ok) {
    const isKept = isWorkedOut(value.value) || mayFail(value.value);
    return success(isKept ? [keep(declaration, value.value, scope)] : []);
  }
  const condition = readCondition(initializer, scope);
  if (condition.ok && !mayFail({ kind: "truth", condition: condition.value })) return success([]);
  // A problem in another function says more than the name of the constant.
  const isElsewhere = !condition.ok && condition.problem.cause !== undefined;
  return isElsewhere ? condition : failure(reportCode(declaration, scope));
}

/** False for a value that has a name of its own already, or that is written into the code. */
function isWorkedOut({ kind }: Value): boolean {
  return ["call", "field", "property", "search", "count", "conversion"].includes(kind);
}

function keep(
  constant: ts.VariableDeclaration | ts.BindingElement,
  value: Value,
  scope: FunctionScope,
): Step {
  const name = nameKeptValue(constant, scope);
  const stored = { kind: "named", name, can: findKinds(value), list: findList(value) } as const;
  scope.kept.set(constant, stored);
  return { kind: "keep", name, value };
}
