import {
  findFunctions,
  findKinds,
  findValues,
  type FunctionModel,
  type Input,
  isOnly,
  type NamedValue,
  mayBeMissing,
  type Operand,
  type Step,
  type Value,
} from "../../models/index.js";
import { expandLiteral } from "./expand-literal.js";

/**
 * The values of the query and the body that the steps use, each one once, in the order of their
 * first use. Those of the path are parameters of the method.
 */
export function findReadInputs(steps: readonly Step[]): Input[] {
  const inputs = findValues(steps)
    .filter((value) => value.kind === "input")
    .filter(({ from }) => from !== "path");
  return [...new Map(inputs.map((input) => [`${input.from} ${input.name}`, input])).values()];
}

/** The names under which the steps store results. */
export function findKeptValues(steps: readonly Step[]): NamedValue[] {
  return findKeepSteps(steps).map(({ name, value }) => ({
    kind: "named",
    name,
    can: findKinds(value),
  }));
}

export function usesQuery(steps: readonly Step[]): boolean {
  return findReadInputs(steps).some(({ from }) => from === "query");
}

/** True when the steps use a value of the body, also one that another function gave them. */
export function usesJson(steps: readonly Step[]): boolean {
  return findValues(steps).some(mayBeJson);
}

/** True when the C# code of the steps calls methods of the folder `Support/`. */
export function usesSupport(steps: readonly Step[]): boolean {
  return usesQuery(steps) || usesJson(steps) || usesOptionalValues(steps);
}

/** True when the C# code of the steps needs the methods of `Support/OptionalValues.cs`. */
export function usesOptionalValues(steps: readonly Step[]): boolean {
  return findValues(steps).some((value) => {
    if (value.kind === "text") {
      return value.parts.some((part) => typeof part !== "string" && needsToText(part));
    }
    return value.kind === "record" && Object.values(value.fields).some(mayBeMissing);
  });
}

/** True when JavaScript and C# write the value differently inside a text. */
export function needsToText(part: Operand): boolean {
  return !isOnly(part, "text");
}

export function mayBeJson(value: Value): boolean {
  return findKinds(value).includes("json");
}

/** Every text and field name that the generated code will hold, also in the called functions. */
export function findTexts(steps: readonly Step[]): string[] {
  const allSteps = [steps, ...findFunctions(steps).map((called) => called.steps)];
  return allSteps.flatMap(findValues).flatMap(findOwnTexts);
}

/** The most levels of lists and objects that a response can have. */
export function measureDepth(steps: readonly Step[]): number {
  return measureSteps(steps, new Map());
}

/** `known` holds the depth of each function, because functions can share many others. */
type KnownDepths = Map<FunctionModel, number>;

function measureSteps(steps: readonly Step[], known: KnownDepths): number {
  const stored = findKeepSteps(steps).map(({ value }) => value);
  // A response can hold a stored result at its deepest place.
  return measureDeepest(findResults(steps), known) + measureDeepest(stored, known);
}

function measureDeepest(values: readonly Value[], known: KnownDepths): number {
  return Math.max(0, ...values.map((value) => measureValue(value, known)));
}

function measureValue(value: Value, known: KnownDepths): number {
  if (value.kind === "call") {
    const { function: called } = value;
    const depth = known.get(called) ?? measureSteps(called.steps, known);
    known.set(called, depth);
    return depth;
  }
  const { kind } = expandLiteral(value);
  if (kind === "list" || kind === "record")
    return 1 + measureDeepest(findInnerValues(value), known);
  return findKinds(value).includes("texts") ? 1 : 0;
}

function findKeepSteps(steps: readonly Step[]): Extract<Step, { kind: "keep" }>[] {
  return steps.flatMap((step) => {
    if (step.kind === "decide") return findKeepSteps([...step.then, ...step.otherwise]);
    return step.kind === "keep" ? [step] : [];
  });
}

/** What the steps send or give back. */
function findResults(steps: readonly Step[]): Value[] {
  return steps.flatMap((step) => {
    switch (step.kind) {
      case "respond":
        return [step.body];
      case "return":
        return [step.value];
      case "keep":
        return [];
      case "decide":
        return findResults([...step.then, ...step.otherwise]);
    }
  });
}

/** The texts of a value, without those of the values that `findValues` gives next to it. */
function findOwnTexts(value: Value): string[] {
  if (value.kind === "input") return [value.name];
  if (value.kind === "record") return Object.keys(value.fields);
  if (value.kind !== "literal") return [];
  const expanded = expandLiteral(value);
  if (expanded.kind === "scalar") {
    return typeof expanded.value === "string" ? [expanded.value] : [];
  }
  const names = expanded.kind === "record" ? Object.keys(expanded.fields) : [];
  return [...names, ...findInnerValues(value).flatMap(findOwnTexts)];
}

function findInnerValues(value: Value): Value[] {
  const expanded = expandLiteral(value);
  if (expanded.kind === "list") return expanded.items;
  return expanded.kind === "record" ? Object.values(expanded.fields) : [];
}
