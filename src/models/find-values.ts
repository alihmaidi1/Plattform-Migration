import type { Condition, FunctionCall, FunctionModel, Scalar, Step, Value } from "./behavior.js";

/** Every value of the steps, with those inside others. The bodies of called functions are left out. */
export function findValues(steps: readonly Step[]): Value[] {
  return steps.flatMap((step) => {
    switch (step.kind) {
      case "respond":
        return openValue(step.body);
      case "return":
      case "keep":
        return openValue(step.value);
      case "decide":
        return [
          ...findOperands(step.condition).flatMap(openValue),
          ...findValues(step.then),
          ...findValues(step.otherwise),
        ];
    }
  });
}

/** Every call of the steps, and those inside the called functions, each of which is opened once. */
export function findCalls(steps: readonly Step[]): FunctionCall[] {
  const calls: FunctionCall[] = [];
  const opened = new Set<string>();
  const waiting = [steps];
  for (const next of waiting) {
    for (const value of findValues(next)) {
      if (value.kind !== "call") continue;
      calls.push(value);
      const id = identifyFunction(value.function);
      if (!opened.has(id)) waiting.push(value.function.steps);
      opened.add(id);
    }
  }
  return calls;
}

/** True when working out the value can fail, so that the request ends with an error. */
export function mayFail(value: Value): boolean {
  const steps: Step[] = [{ kind: "return", value }];
  const allSteps = [steps, ...findFunctions(steps).map((called) => called.steps)];
  return allSteps
    .flatMap(findValues)
    .some((found) => found.kind === "field" && found.withoutValue === "fails");
}

/** Every function that the steps need, each one once. */
export function findFunctions(steps: readonly Step[]): FunctionModel[] {
  const functions = findCalls(steps).map((call) => call.function);
  return [...new Map(functions.map((found) => [identifyFunction(found), found])).values()];
}

export function identifyFunction({ name, source }: Pick<FunctionModel, "name" | "source">): string {
  return `${source.file}#${name}`;
}

/** The value itself and all values inside it. */
function openValue(value: Value): Value[] {
  return [value, ...findInnerValues(value).flatMap(openValue)];
}

function findInnerValues(value: Value): Value[] {
  switch (value.kind) {
    case "text":
      return value.parts.map(toValue);
    case "call":
      return value.arguments.map(toValue);
    case "field":
      return [value.of];
    case "list":
      return value.items;
    case "record":
      return Object.values(value.fields);
    case "truth":
      return findOperands(value.condition);
    case "input":
    case "named":
    case "literal":
    case "nothing":
      return [];
  }
}

function findOperands(condition: Condition): Value[] {
  if ("conditions" in condition) return condition.conditions.flatMap(findOperands);
  if ("condition" in condition) return findOperands(condition.condition);
  return condition.kind === "equals" ? [condition.input, toValue(condition.to)] : [condition.input];
}

function toValue<T extends Value>(part: Scalar | T): T | { kind: "literal"; value: Scalar } {
  return typeof part === "object" ? part : { kind: "literal", value: part };
}
