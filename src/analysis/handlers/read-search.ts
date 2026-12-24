import ts from "typescript";
import {
  changesData,
  type Operand,
  isOnly,
  type NamedValue,
  type Search,
  findRecord,
} from "../../models/index.js";
import { failure, reportSearch, type Result, success } from "../problems/index.js";
import { unwrap } from "../syntax/index.js";
import type { FunctionScope } from "./function-scope.js";
import { isPlainParameter } from "./is-plain-parameter.js";
import { nameKeptValue } from "./name-kept-value.js";

const METHODS: ReadonlyMap<string, Search["wanted"]> = new Map([
  ["find", "first"],
  ["filter", "all"],
  ["findIndex", "position"],
  ["some", "any"],
]);

/** Reads `students.find((student) => student.id === id)`. Nothing when the target is no list. */
export function readSearch(
  target: Operand,
  node: ts.CallExpression,
  scope: FunctionScope,
): Result<Search> | undefined {
  if (!isOnly(target, "items") || !ts.isPropertyAccessExpression(node.expression)) return;
  const wanted = METHODS.get(node.expression.name.text);
  const [test, extra] = node.arguments;
  const asked = test && !extra ? findTest(unwrap(test)) : undefined;
  const symbol = asked && scope.project.checker.getSymbolAtLocation(asked.parameter.name);
  if (!wanted || !asked || !symbol) return failure(reportSearch(node));

  const name = nameKeptValue(asked.parameter, scope);
  const item: NamedValue = { kind: "named", name, can: ["item"], record: findRecord(target) };
  const parameters = new Map([...scope.parameters, [symbol, item] as const]);
  const condition = scope.readCondition(asked.condition, { ...scope, parameters });
  if (
    condition.ok &&
    changesData([{ kind: "decide", condition: condition.value, then: [], otherwise: [] }])
  ) {
    return failure(reportSearch(node));
  }
  return condition.ok
    ? success({ kind: "search", wanted, in: target, item, condition: condition.value })
    : condition;
}

/** The parts of `(student) => condition` and `(student) => { return condition; }`. */
function findTest(
  node: ts.Expression,
): { parameter: ts.ParameterDeclaration; condition: ts.Expression } | undefined {
  // An async function gives a promise, which counts as yes for every item.
  if (!ts.isArrowFunction(node) || node.modifiers) return;
  const [parameter, second] = node.parameters;
  if (!parameter || second || !isPlainParameter(parameter)) return;
  const { body } = node;
  if (!ts.isBlock(body)) return { parameter, condition: body };
  const [statement, more] = body.statements;
  const answer = statement && !more && ts.isReturnStatement(statement) && statement.expression;
  return answer ? { parameter, condition: answer } : undefined;
}
