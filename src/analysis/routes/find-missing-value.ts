import { findValues, type FunctionModel } from "../../models/index.js";

/** A parameter that the function reads from the path, although the path does not have it. */
export function findMissingValue(
  { steps }: FunctionModel,
  pathParameters: readonly string[],
): string | undefined {
  return findValues(steps)
    .filter((value) => value.kind === "input")
    .find(({ from, name }) => from === "path" && !pathParameters.includes(name))?.name;
}
