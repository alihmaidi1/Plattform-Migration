import {
  findKinds,
  type FunctionCall,
  type FunctionModel,
  identifyFunction,
  isOnly,
  type ValueKind,
} from "../../models/index.js";

type Owner = Pick<FunctionModel, "name" | "source">;

/** What each parameter can be that gets more than plain text in some call. */
export type WideParameters = Map<string, ReadonlySet<ValueKind>>;

/** Adds what one call gives to the parameters. */
export function widenParameters(
  wide: WideParameters,
  owner: Owner,
  values: FunctionCall["arguments"],
): void {
  for (const [index, value] of values.entries()) {
    if (typeof value === "string" || isOnly(value, "text")) continue;
    const parameter = identifyParameter(owner, index);
    wide.set(parameter, new Set([...(wide.get(parameter) ?? ["text"]), ...findKinds(value)]));
  }
}

export function findParameterKinds(
  wide: WideParameters,
  owner: Owner,
  index: number,
): readonly ValueKind[] {
  return [...(wide.get(identifyParameter(owner, index)) ?? ["text" as const])];
}

/** Grows with everything that is added. */
export function measureWidth(wide: WideParameters): number {
  return [...wide.values()].reduce((total, kinds) => total + kinds.size, 0);
}

function identifyParameter(owner: Owner, index: number): string {
  return `${identifyFunction(owner)}#${String(index)}`;
}
