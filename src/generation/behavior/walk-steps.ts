import type { Condition, Input, RouteModel, Step, Value } from "../../models/index.js";
import { expandLiteral } from "./expand-literal.js";

type SimpleCondition = Exclude<Condition, { kind: "not" | "all" | "any" }>;

/** The query values that the steps use, each one once, in the order of their first use. */
export function findQueryInputs(steps: readonly Step[]): Input[] {
  const inputs = [
    ...findConditions(steps).flatMap(findConditionInputs),
    ...findBodies(steps).flatMap(findValueInputs),
  ].filter(({ from }) => from === "query");
  return [...new Map(inputs.map((input) => [input.name, input])).values()];
}

export function usesQuery({ steps }: Pick<RouteModel, "steps">): boolean {
  return findQueryInputs(steps).length > 0;
}

/** Every text and field name that the generated code will hold. */
export function findTexts(steps: readonly Step[]): string[] {
  return [
    ...findQueryInputs(steps).map(({ name }) => name),
    ...findConditions(steps).flatMap(findConditionTexts),
    ...findBodies(steps).flatMap(findValueTexts),
  ];
}

/** The levels of lists and objects in the deepest response. */
export function measureDepth(steps: readonly Step[]): number {
  return Math.max(0, ...findBodies(steps).map(measureValue));
}

function findBodies(steps: readonly Step[]): Value[] {
  return steps.flatMap((step) =>
    step.kind === "respond" ? [step.body] : findBodies([...step.then, ...step.otherwise]),
  );
}

/** The conditions of all steps, without `not`, `all` and `any`. */
function findConditions(steps: readonly Step[]): SimpleCondition[] {
  return steps.flatMap((step) =>
    step.kind === "respond"
      ? []
      : [
          ...splitCondition(step.condition),
          ...findConditions(step.then),
          ...findConditions(step.otherwise),
        ],
  );
}

function splitCondition(condition: Condition): SimpleCondition[] {
  if ("conditions" in condition) return condition.conditions.flatMap(splitCondition);
  return "condition" in condition ? splitCondition(condition.condition) : [condition];
}

function findConditionInputs(condition: SimpleCondition): Input[] {
  if (condition.kind !== "equals" || typeof condition.to === "string") return [condition.input];
  return [condition.input, condition.to];
}

function findConditionTexts(condition: SimpleCondition): string[] {
  return condition.kind === "equals" && typeof condition.to === "string" ? [condition.to] : [];
}

function findValueInputs(value: Value): Input[] {
  if (value.kind === "input") return [value];
  if (value.kind === "text") return value.parts.filter((part) => typeof part !== "string");
  return findInnerValues(value).flatMap(findValueInputs);
}

function findValueTexts(value: Value): string[] {
  const expanded = expandLiteral(value);
  const inner = findInnerValues(value).flatMap(findValueTexts);
  switch (expanded.kind) {
    case "scalar":
      return typeof expanded.value === "string" ? [expanded.value] : [];
    case "text":
      return expanded.parts.filter((part) => typeof part === "string");
    case "record":
      return [...Object.keys(expanded.fields), ...inner];
    case "input":
    case "list":
      return inner;
  }
}

function measureValue(value: Value): number {
  const { kind } = expandLiteral(value);
  if (kind === "list" || kind === "record") {
    return 1 + Math.max(0, ...findInnerValues(value).map(measureValue));
  }
  // A query value can be a list of texts.
  return value.kind === "input" && value.from === "query" ? 1 : 0;
}

function findInnerValues(value: Value): Value[] {
  const expanded = expandLiteral(value);
  if (expanded.kind === "list") return expanded.items;
  return expanded.kind === "record" ? Object.values(expanded.fields) : [];
}
