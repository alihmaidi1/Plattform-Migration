import ts from "typescript";
import type { Step } from "../../models/index.js";
import { failure, type Problem, type Result, success } from "../problems/index.js";
import { isConst } from "./find-constant.js";
import { findInputSource, findTakenInput } from "./find-input.js";
import type { FunctionScope } from "./function-scope.js";
import { nameResult } from "./name-result.js";
import { reportCode } from "./report-code.js";
import { readCondition } from "./read-condition.js";
import { readOperand } from "./read-operand.js";
import { readValue } from "./read-value.js";

/**
 * Reads constants. The result of a function gets a step that stores it. The others add none:
 * whoever reads the name reads the value behind it.
 */
export function readConstants(
  { declarationList }: ts.VariableStatement,
  scope: FunctionScope,
): Result<Step[]> {
  const steps: Step[] = [];
  for (const declaration of declarationList.declarations) {
    if (!isConst(declaration)) return failure(reportCode(declaration, scope));
    const step = readResult(declaration, scope);
    if (step && !step.ok) return step;
    if (step) steps.push(step.value);
    else {
      const problem = findProblem(declaration, scope);
      if (problem) return failure(problem);
    }
  }
  return success(steps);
}

/** Reads `const name = call()`. */
function readResult(
  declaration: ts.VariableDeclaration,
  scope: FunctionScope,
): Result<Step> | undefined {
  const { name, initializer } = declaration;
  const operand = initializer && ts.isIdentifier(name) && readOperand(initializer, scope);
  if (!operand) return;
  if (!operand.ok) return operand;
  if (operand.value.kind !== "call") return;
  return success({ kind: "keep", name: nameResult(declaration, scope), value: operand.value });
}

function findProblem(
  declaration: ts.VariableDeclaration,
  scope: FunctionScope,
): Problem | undefined {
  const { name, initializer } = declaration;
  if (!initializer) return reportCode(declaration, scope);
  const hasSource = findInputSource(initializer, scope) !== undefined;
  if (ts.isObjectBindingPattern(name)) {
    // const {} = audit(req); takes no name, but still makes the call.
    const isReadable = name.elements.every((element) => findTakenInput(element, scope));
    return hasSource && isReadable ? undefined : reportCode(declaration, scope);
  }
  if (!ts.isIdentifier(name)) return reportCode(declaration, scope);
  if (hasSource) return;
  const value = readValue(initializer, scope);
  if (value.ok) return;
  const condition = readCondition(initializer, scope);
  if (condition.ok) return;
  // A problem in another function says more than the name of the constant.
  const isElsewhere = condition.problem.cause !== undefined;
  return isElsewhere ? condition.problem : reportCode(declaration, scope);
}
