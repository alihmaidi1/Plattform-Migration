import type { Step, Value } from "./behavior.js";
import { findCounters, findFunctions, findLists, findValues } from "./find-values.js";

/** True when the steps change a list or a counter, also through a called function. */
export function changesData(steps: readonly Step[]): boolean {
  return [steps, ...findFunctions(steps).map((called) => called.steps)].some(changesItself);
}

function changesItself(steps: readonly Step[]): boolean {
  return (
    steps.some(isChange) || findValues(steps).some(({ kind }) => kind === "take" || kind === "next")
  );
}

function isChange(step: Step): boolean {
  if (step.kind === "decide") return [...step.then, ...step.otherwise].some(isChange);
  return ["add", "set", "put", "replace"].includes(step.kind);
}

/** True when the value uses lists and counters, so that its place among the steps counts. */
export function readsData(value: Value): boolean {
  const steps: Step[] = [{ kind: "return", value }];
  if (findLists(steps).length > 0 || findCounters(steps).length > 0) return true;
  // The list or item itself can be a parameter, also of a called function.
  const allSteps = [steps, ...findFunctions(steps).map((called) => called.steps)];
  return changesData(steps) || allSteps.flatMap(findValues).some(isPartOfList);
}

function isPartOfList({ kind }: Value): boolean {
  return ["property", "count", "search", "at"].includes(kind);
}
