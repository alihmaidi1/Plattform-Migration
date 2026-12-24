import {
  findAllSteps,
  findFunctions,
  findInputs,
  findKinds,
  findList,
  findValues,
  type FunctionModel,
  type Input,
  isOnly,
  type ListModel,
  type NamedValue,
  mayBeMissing,
  type Operand,
  type Step,
  type Value,
} from "../../models/index.js";
import { expandLiteral } from "./expand-literal.js";

/**
 * The values of the request that the steps read themselves, each one once, in the order of their
 * first use. The others are parameters of the method.
 */
export function findReadInputs(steps: readonly Step[]): Input[] {
  return findOwnInputs(steps).filter((input) => !isPassed(input));
}

/**
 * The values of the path, and the body with known fields, that a function with the whole request
 * uses, each one once. It also gets those of the functions that it calls, to pass them on.
 */
export function findPassedInputs(steps: readonly Step[]): Input[] {
  const passed = findInputs(steps).filter(isPassed);
  return [
    ...passed.filter(({ from }) => from === "path"),
    ...passed.filter(({ from }) => from === "body"),
  ];
}

/** ASP.NET Core reads these before the method of the controller starts. */
function isPassed({ from, record }: Input): boolean {
  return from === "path" || record !== undefined;
}

/** True when the steps read a body that can be anything, also in the called functions. */
export function readsAnyBody(steps: readonly Step[]): boolean {
  return findInputs(steps).some(({ from, record }) => from === "body" && !record);
}

function findOwnInputs(steps: readonly Step[]): Input[] {
  const inputs = findValues(steps).filter((value) => value.kind === "input");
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

/** True when the function can let a request go on, so that it may give no answer. */
export function mayPass({ steps }: FunctionModel): boolean {
  return findAllSteps(steps).some(({ kind }) => kind === "pass");
}

/** The names for the answers of the functions that the steps ask. */
export function findAskedAnswers(steps: readonly Step[]): NamedValue[] {
  return findAllSteps(steps).flatMap((step) =>
    step.kind === "ask" ? [{ kind: "named", name: step.name, can: [] }] : [],
  );
}

/** True when the function needs `Support/Answers.cs`. A controller has methods of its own. */
export function buildsAnswers({ givesAnswers, steps }: FunctionModel): boolean {
  const answers = findAllSteps(steps).filter((step) => step.kind === "respond");
  return givesAnswers === true && answers.some(({ status }) => status !== 204);
}

/** The names that the searches of the steps give to one item. */
export function findSearchItems(steps: readonly Step[]): NamedValue[] {
  return findValues(steps).flatMap((value) => (value.kind === "search" ? [value.item] : []));
}

/** True when the steps use a list or a counter by its own name. */
export function usesStoredData(steps: readonly Step[]): boolean {
  return findValues(steps).some(({ kind }) => ["stored", "counter", "next"].includes(kind));
}

/** True when the C# code of the steps needs the methods of `Support/ListValues.cs`. */
export function usesPlaces(steps: readonly Step[]): boolean {
  return (
    findValues(steps).some(({ kind }) => kind === "at" || kind === "take") ||
    findAllSteps(steps).some(({ kind }) => kind === "put")
  );
}

/** The lists for which the steps make new items. */
export function findFilledLists(steps: readonly Step[]): ListModel[] {
  return findValues(steps).flatMap((value) => (value.kind === "new-item" ? [value.list] : []));
}

/** True when the C# code of the steps needs the methods of `Support/NumberValues.cs`. */
export function usesConversions(steps: readonly Step[]): boolean {
  return findValues(steps).some((value) => value.kind === "conversion");
}

/** True when a text holds a number that is known only when the project runs. */
export function writesNumbers(steps: readonly Step[]): boolean {
  return findValues(steps).some(
    (value) =>
      value.kind === "text" &&
      value.parts.some((part) => typeof part !== "string" && isOnly(part, "number")),
  );
}

export function usesQuery(steps: readonly Step[]): boolean {
  return findReadInputs(steps).some(({ from }) => from === "query");
}

/** True when the steps use a value of the body, also one that another function gave them. */
export function usesJson(steps: readonly Step[]): boolean {
  return findValues(steps).some(mayBeJson);
}

/** True when a null goes into a field that tells null from a missing value. */
function writesJsonNull(steps: readonly Step[]): boolean {
  const items = findValues(steps).filter((value) => value.kind === "new-item");
  const isInItem = items.some(({ list, fields }) =>
    list.fields.some(({ name, can }) => can.includes("json") && isNull(fields[name])),
  );
  const isSet = findAllSteps(steps).some(
    (step) => step.kind === "set" && step.can.includes("json") && isNull(step.value),
  );
  return isInItem || isSet;
}

function isNull(value: Value | undefined): boolean {
  return value?.kind === "literal" && value.value === null;
}

/** True when the C# code of the steps calls methods of the folder `Support/`. */
export function usesSupport(steps: readonly Step[]): boolean {
  return [
    usesQuery,
    usesJson,
    usesOptionalValues,
    usesConversions,
    usesPlaces,
    writesJsonNull,
    writesNumbers,
  ].some((uses) => uses(steps));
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
  return !isOnly(part, "text") && !isOnly(part, "number");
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
    // The function can put an argument at its deepest place.
    return depth + measureDeepest(value.arguments, known);
  }
  const { kind } = expandLiteral(value);
  if (kind === "list" || kind === "record")
    return 1 + measureDeepest(findInnerValues(value), known);
  const kinds = findKinds(value);
  if (kinds.includes("texts")) return 1;
  // The nested fields of a property are measured with its whole item, which is deep enough.
  if (value.kind === "new-item") return 1 + measureDeepest(Object.values(value.fields), known);
  const list = findList(value.kind === "property" ? value.of : value);
  return (list ? measureItem(list) : 0) + (kinds.includes("items") ? 1 : 0);
}

function measureItem({ items }: ListModel): number {
  return Math.max(0, ...items.map((value) => measureValue({ kind: "literal", value }, new Map())));
}

function findKeepSteps(steps: readonly Step[]): Extract<Step, { kind: "keep" }>[] {
  return findAllSteps(steps).filter((step) => step.kind === "keep");
}

/** What the steps send, give back or store in a list. */
function findResults(steps: readonly Step[]): Value[] {
  return steps.flatMap((step) => {
    switch (step.kind) {
      case "respond":
        return [step.body];
      case "return":
        return [step.value];
      case "add":
      case "put":
        return [step.item];
      case "set":
        return [step.value];
      case "ask":
      case "answer":
        return [step.call];
      case "pass":
      case "keep":
      case "replace":
      case "run":
        return [];
      case "decide":
        return findResults([...step.then, ...step.otherwise]);
    }
  });
}

/** The texts of a value, without those of the values that `findValues` gives next to it. */
function findOwnTexts(value: Value): string[] {
  if (value.kind === "input") return [value.name];
  if (value.kind === "stored") {
    return value.list.items.flatMap((item) => findOwnTexts({ kind: "literal", value: item }));
  }
  if ("fields" in value) return Object.keys(value.fields);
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
