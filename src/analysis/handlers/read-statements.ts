import ts from "typescript";
import type { Step } from "../../models/index.js";
import {
  failure,
  reportMixedEndings,
  reportStatement,
  type Result,
  success,
} from "../problems/index.js";
import { checkConstants } from "./check-constants.js";
import type { HandlerScope } from "./handler-scope.js";
import { readCondition } from "./read-condition.js";
import { readResponse } from "./read-response.js";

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
  scope: HandlerScope,
): Result<Flow> {
  const steps: Step[] = [];
  let ending: Ending = "open";
  for (const statement of statements) {
    if (ending !== "open") {
      // Only `return;` does nothing after the response.
      if (!isEmptyReturn(statement)) return failure(reportStatement(statement));
      ending = "returned";
      continue;
    }
    const flow = readStatement(statement, scope);
    if (!flow.ok) return flow;
    steps.push(...flow.value.steps);
    ending = flow.value.ending;
  }
  return success({ steps, ending });
}

/** The body of `(req, res) => res.json(1)`. */
export function readExpressionBody(body: ts.Expression, scope: HandlerScope): Result<Flow> {
  const step = readResponse(body, scope);
  return step.ok ? success({ steps: [step.value], ending: "returned" }) : step;
}

function readStatement(statement: ts.Statement, scope: HandlerScope): Result<Flow> {
  if (ts.isIfStatement(statement)) return readIf(statement, scope);
  if (ts.isVariableStatement(statement)) {
    const problem = checkConstants(statement, scope);
    return problem ? failure(problem) : success({ steps: [], ending: "open" });
  }
  const isReturn = ts.isReturnStatement(statement);
  if ((!isReturn && !ts.isExpressionStatement(statement)) || !statement.expression) {
    return failure(reportStatement(statement));
  }
  const step = readResponse(statement.expression, scope);
  return step.ok ? success({ steps: [step.value], ending: isReturn ? "returned" : "sent" }) : step;
}

function readIf(statement: ts.IfStatement, scope: HandlerScope): Result<Flow> {
  const condition = readCondition(statement.expression, scope);
  if (!condition.ok) return condition;
  const then = readBranch(statement.thenStatement, scope);
  if (!then.ok) return then;
  const otherwise = readBranch(statement.elseStatement, scope);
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

function readBranch(branch: ts.Statement | undefined, scope: HandlerScope): Result<Flow> {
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
