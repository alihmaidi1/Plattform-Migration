import ts from "typescript";
import type { Step } from "../../models/index.js";
import { failure, reportMixedEndings, type Result, success } from "../problems/index.js";
import type { FunctionScope } from "./function-scope.js";
import { narrowScope } from "./narrow-scope.js";
import { reportCode } from "./report-code.js";
import { readChange } from "./read-change.js";
import { readCondition } from "./read-condition.js";
import { readConstants } from "./read-constants.js";
import { readResponse } from "./read-response.js";
import { readReturn } from "./read-return.js";

/**
 * After `sent`, the response is out but the handler runs on, as after `res.json(1);` without a
 * `return`. After `open`, some way through the statements has not answered yet.
 */
type Ending = "open" | "sent" | "returned";

export interface Flow {
  steps: Step[];
  ending: Ending;
}

export function readStatements(
  statements: readonly ts.Statement[],
  scope: FunctionScope,
): Result<Flow> {
  const steps: Step[] = [];
  let ending: Ending = "open";
  let current = scope;
  for (const statement of statements) {
    if (ending !== "open") {
      // Only `return;` does nothing after the response.
      if (!isEmptyReturn(statement)) return failure(reportCode(statement, scope));
      ending = "returned";
      continue;
    }
    const flow = readStatement(statement, current);
    if (!flow.ok) return flow;
    steps.push(...flow.value.steps);
    ending = flow.value.ending;
    current = narrowAfter(flow.value.steps, current);
  }
  return success({ steps, ending });
}

/** When one branch of an `if` has ended, what follows knows that the condition was not so. */
function narrowAfter([step]: readonly Step[], scope: FunctionScope): FunctionScope {
  if (step?.kind !== "decide") return scope;
  if (endsAlways(step.then)) return narrowScope(scope, step.condition, false);
  return endsAlways(step.otherwise) ? narrowScope(scope, step.condition, true) : scope;
}

function endsAlways(steps: readonly Step[]): boolean {
  const last = steps.at(-1);
  if (last?.kind === "decide") return endsAlways(last.then) && endsAlways(last.otherwise);
  return last !== undefined && ["respond", "answer", "return", "pass"].includes(last.kind);
}

/** The body of `(req, res) => res.json(1)` or `(name) => name`. */
export function readExpressionBody(body: ts.Expression, scope: FunctionScope): Result<Flow> {
  if (!scope.response) return readResult(body, scope);
  const step = readResponse(body, scope);
  return step.ok ? success({ steps: [step.value], ending: "returned" }) : step;
}

/** What a function that is no handler gives back. */
function readResult(result: ts.Expression | undefined, scope: FunctionScope): Result<Flow> {
  const step = readReturn(result, scope);
  return step.ok ? success({ steps: [step.value], ending: "returned" }) : step;
}

function readStatement(statement: ts.Statement, scope: FunctionScope): Result<Flow> {
  if (ts.isIfStatement(statement)) return readIf(statement, scope);
  if (ts.isVariableStatement(statement)) {
    const steps = readConstants(statement, scope);
    return steps.ok ? success({ steps: steps.value, ending: "open" }) : steps;
  }
  const isReturn = ts.isReturnStatement(statement);
  if (isReturn && !scope.response) return readResult(statement.expression, scope);
  const change = ts.isExpressionStatement(statement)
    ? readChange(statement.expression, scope)
    : undefined;
  if (change) return change.ok ? success({ steps: [change.value], ending: "open" }) : change;
  if ((!isReturn && !ts.isExpressionStatement(statement)) || !statement.expression) {
    return failure(reportCode(statement, scope));
  }
  const step = readResponse(statement.expression, scope);
  return step.ok ? success({ steps: [step.value], ending: isReturn ? "returned" : "sent" }) : step;
}

function readIf(statement: ts.IfStatement, scope: FunctionScope): Result<Flow> {
  const condition = readCondition(statement.expression, scope);
  if (!condition.ok) return condition;
  const then = readBranch(statement.thenStatement, narrowScope(scope, condition.value, true));
  if (!then.ok) return then;
  const otherwise = readBranch(statement.elseStatement, narrowScope(scope, condition.value, false));
  if (!otherwise.ok) return otherwise;

  const ending = joinEndings(then.value.ending, otherwise.value.ending);
  if (!ending) return failure(reportMixedEndings(statement));
  const step: Step = {
    kind: "decide",
    condition: condition.value,
    then: then.value.steps,
    otherwise: otherwise.value.steps,
  };
  return success({ steps: [step], ending });
}

function readBranch(branch: ts.Statement | undefined, scope: FunctionScope): Result<Flow> {
  if (!branch) return success({ steps: [], ending: "open" });
  return readStatements(ts.isBlock(branch) ? branch.statements : [branch], scope);
}

/** Nothing when the next statement would run both with and without a response that is sent. */
function joinEndings(one: Ending, other: Ending): Ending | undefined {
  if (one === other) return one;
  const endings = [one, other];
  if (!endings.includes("open")) return "sent";
  return endings.includes("sent") ? undefined : "open";
}

function isEmptyReturn(statement: ts.Statement): boolean {
  return ts.isReturnStatement(statement) && !statement.expression;
}
