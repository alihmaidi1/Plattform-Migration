import ts from "typescript";
import {
  findKinds,
  findRecord,
  mayBeNaN,
  mayFail,
  type NamedValue,
  readsData,
  type Step,
  type Value,
} from "../../models/index.js";
import { unwrap } from "../syntax/index.js";
import { failure, type Result, success } from "../problems/index.js";
import { findMember } from "./find-member.js";
import { isConst } from "./find-constant.js";
import { findInputSource, findTakenInput, findTakenName } from "./find-input.js";
import type { FunctionScope } from "./function-scope.js";
import { nameKeptValue } from "./name-kept-value.js";
import { reportCode } from "./report-code.js";
import { readCondition } from "./read-condition.js";
import { readAddedItem } from "./read-new-item.js";
import { readSum, readTake } from "./read-list-value.js";
import { applyChecks, readOperand } from "./read-operand.js";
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
  if (ts.isArrayBindingPattern(name)) return readTaken(name, initializer, scope) ?? unsupported;
  if (!ts.isIdentifier(name)) return unsupported;
  return hasInputs ? success([]) : readNamed(declaration, initializer, scope);
}

/** Reads `const [removed] = students.splice(index, 1)`. */
function readTaken(
  { elements }: ts.ArrayBindingPattern,
  initializer: ts.Expression,
  scope: FunctionScope,
): Result<Step[]> | undefined {
  const [element, second] = elements;
  if (!element || second || !ts.isBindingElement(element)) return;
  if (!ts.isIdentifier(element.name) || element.initializer || element.dotDotDotToken) return;
  const taken = readTake(unwrap(initializer), scope);
  return taken?.ok ? success([keep(element, taken.value, scope)]) : taken;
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
    steps.push(keep(element, applyChecks(field, scope), scope));
  }
  return success(steps);
}

/** Reads `const name = value`. */
function readNamed(
  declaration: ts.VariableDeclaration,
  initializer: ts.Expression,
  scope: FunctionScope,
): Result<Step[]> {
  const known = readKnownValue(declaration, initializer, scope);
  if (known && !known.ok) return known;
  const value = known ?? readValue(initializer, scope);
  if (value.ok) {
    // What reads a list has to be worked out here, before a later step changes the list.
    const isKept = isWorkedOut(value.value) || mayFail(value.value) || readsData(value.value);
    return success(isKept ? [keep(declaration, value.value, scope)] : []);
  }
  const condition = readCondition(initializer, scope);
  const truth = condition.ok && ({ kind: "truth", condition: condition.value } as const);
  if (truth && !mayFail(truth) && !readsData(truth)) return success([]);
  // A problem in another function says more than the name of the constant.
  const isElsewhere = !condition.ok && condition.problem.cause !== undefined;
  return isElsewhere ? condition : failure(reportCode(declaration, scope));
}

/** Reads a new item, a sum or an operand. A problem in one of them says more than the constant. */
function readKnownValue(
  declaration: ts.VariableDeclaration,
  initializer: ts.Expression,
  scope: FunctionScope,
): Result<Value> | undefined {
  return (
    readAddedItem(declaration, scope) ??
    readSum(initializer, scope) ??
    readOperand(initializer, scope)
  );
}

/** False for a value that has a name of its own already, or that is written into the code. */
function isWorkedOut({ kind }: Value): boolean {
  return ["call", "field", "property", "search", "count", "conversion", "sum"].includes(kind);
}

function keep(
  constant: ts.VariableDeclaration | ts.BindingElement,
  value: Value,
  scope: FunctionScope,
): Step {
  const name = nameKeptValue(constant, scope);
  const stored: NamedValue = {
    kind: "named",
    name,
    can: findKinds(value),
    record: findRecord(value),
    ...(mayBeNaN(value) ? { mayBeNaN: true } : {}),
  };
  scope.kept.set(constant, stored);
  return { kind: "keep", name, value };
}
