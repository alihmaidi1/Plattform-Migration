import type { CounterModel, ListModel } from "./list.js";
import { mayBeMissing } from "./value-kinds.js";
import type {
  Condition,
  FunctionCall,
  FunctionModel,
  Input,
  Scalar,
  Step,
  Value,
} from "./behavior.js";

/** Every value of the steps, with those inside others. The bodies of called functions are left out. */
export function findValues(steps: readonly Step[]): Value[] {
  return steps.flatMap((step) => {
    switch (step.kind) {
      case "respond":
        return [
          ...(typeof step.status === "number" ? [] : openValue(step.status)),
          ...openValue(step.body),
        ];
      case "return":
      case "keep":
        return openValue(step.value);
      case "decide":
        return [
          ...findOperands(step.condition).flatMap(openValue),
          ...findValues(step.then),
          ...findValues(step.otherwise),
        ];
      case "add":
        return [step.to, step.item].flatMap(openValue);
      case "set":
        return [step.of, step.value].flatMap(openValue);
      case "put":
        return [step.in, step.index, step.item].flatMap(openValue);
      case "replace":
        return [{ kind: "stored" as const, list: step.list }, step.by].flatMap(openValue);
      case "run":
        return openValue(step.value);
      case "ask":
      case "answer":
        return openValue(step.call);
      case "pass":
        return [];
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
      const id = identifyDeclaration(value.function);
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
    .some(
      (found) =>
        (found.kind === "field" && found.withoutValue === "fails") ||
        (found.kind === "property" && found.withoutValue === "fails" && mayBeMissing(found.of)),
    );
}

/** Every list that the steps use, each one once, also in the called functions. */
export function findLists(steps: readonly Step[]): ListModel[] {
  return findOnce(steps, (value) =>
    value.kind === "stored" || value.kind === "new-item" ? value.list : undefined,
  );
}

/** Every counter that the steps use, each one once, also in the called functions. */
export function findCounters(steps: readonly Step[]): CounterModel[] {
  return findOnce(steps, (value) =>
    value.kind === "counter" || value.kind === "next" ? value.counter : undefined,
  );
}

function findOnce<T extends Pick<FunctionModel, "name" | "source">>(
  steps: readonly Step[],
  find: (value: Value) => T | undefined,
): T[] {
  const allSteps = [steps, ...findFunctions(steps).map((called) => called.steps)];
  const found = allSteps.flatMap(findValues).flatMap((value) => find(value) ?? []);
  return [...new Map(found.map((one) => [identifyDeclaration(one), one])).values()];
}

/** Every function that the steps need, each one once. */
export function findFunctions(steps: readonly Step[]): FunctionModel[] {
  const functions = findCalls(steps).map((call) => call.function);
  return [...new Map(functions.map((found) => [identifyDeclaration(found), found])).values()];
}

/** Every value of the request that the steps read, each one once, also in the called functions. */
export function findInputs(steps: readonly Step[]): Input[] {
  const allSteps = [steps, ...findFunctions(steps).map((called) => called.steps)];
  const inputs = allSteps.flatMap(findValues).filter((value) => value.kind === "input");
  return [...new Map(inputs.map((input) => [`${input.from} ${input.name}`, input])).values()];
}

/** The same for two functions, lists or counters only when they are one. */
export function identifyDeclaration({
  name,
  source,
}: Pick<FunctionModel, "name" | "source">): string {
  return `${source.file}#${name}`;
}

/** The value itself and all values inside it. */
function openValue(value: Value): Value[] {
  return [value, ...findInnerValues(value).flatMap(openValue)];
}

function findInnerValues(value: Value): Value[] {
  if ("of" in value) return [value.of];
  if ("index" in value) return [value.in, value.index];
  if ("fields" in value) return Object.values(value.fields);
  if ("counter" in value) return [];
  switch (value.kind) {
    case "text":
      return value.parts.map(toValue);
    case "call":
      return value.arguments;
    case "search":
      return [value.in, ...findOperands(value.condition)];
    case "list":
      return value.items;
    case "truth":
      return findOperands(value.condition);
    case "input":
    case "named":
    case "literal":
    case "nothing":
    case "stored":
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
