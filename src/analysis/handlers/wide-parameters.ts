import {
  findCalls,
  type FunctionModel,
  identifyFunction,
  isOnly,
  type Step,
} from "../../models/index.js";

/** The parameters that get more than one plain text in some call, such as a value of the query. */
export type WideParameters = ReadonlySet<string>;

export function findWideParameters(steps: readonly Step[]): string[] {
  return findCalls(steps).flatMap((call) =>
    call.arguments.flatMap((argument, index) =>
      typeof argument === "string" || isOnly(argument, "text")
        ? []
        : [identifyParameter(call.function, index)],
    ),
  );
}

export function identifyParameter(
  owner: Pick<FunctionModel, "name" | "source">,
  index: number,
): string {
  return `${identifyFunction(owner)}#${String(index)}`;
}
