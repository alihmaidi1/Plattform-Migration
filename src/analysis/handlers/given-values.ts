import {
  findKinds,
  findList,
  type FunctionCall,
  type FunctionModel,
  identifyDeclaration,
  type ListModel,
  type NamedValue,
  type ValueKind,
} from "../../models/index.js";

type Owner = Pick<FunctionModel, "name" | "source">;

interface Given {
  can: ReadonlySet<ValueKind>;
  lists: ReadonlySet<ListModel>;
}

/** What each parameter gets, over all calls that were read. */
export type GivenValues = Map<string, Given>;

/** Adds what one call gives to the parameters. */
export function addGivenValues(
  given: GivenValues,
  owner: Owner,
  values: FunctionCall["arguments"],
): void {
  for (const [index, value] of values.entries()) {
    const parameter = identifyParameter(owner, index);
    const known = given.get(parameter);
    const kinds = typeof value === "string" ? (["text"] as const) : findKinds(value);
    const list = typeof value === "string" ? undefined : findList(value);
    given.set(parameter, {
      can: new Set([...(known?.can ?? []), ...kinds]),
      lists: new Set([...(known?.lists ?? []), ...(list ? [list] : [])]),
    });
  }
}

export function findGiven(
  given: GivenValues,
  owner: Owner,
  index: number,
): Pick<NamedValue, "can" | "list"> {
  const { can = [], lists = [] } = given.get(identifyParameter(owner, index)) ?? {};
  const [list, second] = lists;
  const kinds = [...can];
  const others = kinds.filter((kind) => kind !== "missing");
  const isMixed = second !== undefined || (list !== undefined && others.length > 1);
  // Nothing can be asked of a value that is an item in one call and something else in another.
  if (!isMixed) return { can: kinds, list };
  return { can: kinds.includes("missing") ? ["object", "missing"] : ["object"] };
}

/** Grows with everything that is added. */
export function measureGiven(given: GivenValues): number {
  return [...given.values()].reduce((total, { can, lists }) => total + can.size + lists.size, 0);
}

function identifyParameter(owner: Owner, index: number): string {
  return `${identifyDeclaration(owner)}#${String(index)}`;
}
