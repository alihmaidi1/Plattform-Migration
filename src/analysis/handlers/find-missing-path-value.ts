import { findInputs, type FunctionModel } from "../../models/index.js";

/** A parameter that the function reads from the path, although the path does not have it. */
export function findMissingPathValue(
  { steps }: FunctionModel,
  pathParameters: readonly string[],
): string | undefined {
  return findInputs(steps).find(
    ({ from, name }) => from === "path" && !pathParameters.includes(name),
  )?.name;
}
