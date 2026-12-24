import {
  findKinds,
  findList,
  type FunctionCall,
  type FunctionModel,
  identifyDeclaration,
  type ListModel,
  mayBeNaN,
  type NamedValue,
  type ValueKind,
} from "../../models/index.js";

type Owner = Pick<FunctionModel, "name" | "source">;

interface Given {
  can: ReadonlySet<ValueKind>;
  /** By the ID of the list, because a list is read again with other fields. */
  lists: ReadonlyMap<string, ListModel>;
  mayBeNaN: boolean;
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
      lists: new Map([
        ...(known?.lists ?? []),
        ...(list ? [[identifyDeclaration(list), list] as const] : []),
      ]),
      mayBeNaN: known?.mayBeNaN === true || (typeof value !== "string" && mayBeNaN(value)),
    });
  }
}

export function findGiven(
  given: GivenValues,
  owner: Owner,
  index: number,
): Pick<NamedValue, "can" | "list" | "mayBeNaN"> {
  const known = given.get(identifyParameter(owner, index));
  const { can = [], lists } = known ?? {};
  const [list, second] = lists?.values() ?? [];
  const kinds = [...can];
  const others = kinds.filter((kind) => kind !== "missing");
  const isMixed = second !== undefined || (list !== undefined && others.length > 1);
  // Nothing can be asked of a value that is an item in one call and something else in another.
  if (!isMixed) return { can: kinds, list, ...(known?.mayBeNaN ? { mayBeNaN: true } : {}) };
  return { can: kinds.includes("missing") ? ["object", "missing"] : ["object"] };
}

/** Grows with everything that is added. */
export function measureGiven(given: GivenValues): number {
  return [...given.values()].reduce(
    (total, { can, lists, mayBeNaN }) => total + can.size + lists.size + Number(mayBeNaN),
    0,
  );
}

function identifyParameter(owner: Owner, index: number): string {
  return `${identifyDeclaration(owner)}#${String(index)}`;
}
