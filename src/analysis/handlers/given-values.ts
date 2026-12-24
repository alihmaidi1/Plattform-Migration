import {
  findKinds,
  findList,
  type FunctionCall,
  type FunctionModel,
  identifyDeclaration,
  type ListModel,
  mayBeNaN,
  type NamedValue,
  type Value,
  type ValueKind,
} from "../../models/index.js";

type Owner = Pick<FunctionModel, "name" | "source">;

interface Given {
  can: ReadonlySet<ValueKind>;
  /** By the ID of the list, because a list is read again with other fields. */
  lists: ReadonlyMap<string, ListModel>;
  mayBeNaN: boolean;
  /** The numbers that stand in the code of the calls. */
  numbers: ReadonlySet<number>;
  /** Whether it also gets a number that only the running project knows. */
  hasOtherNumbers: boolean;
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
    const list = findList(value);
    const numbers = findNumbers(value);
    given.set(parameter, {
      can: new Set([...(known?.can ?? []), ...findKinds(value)]),
      lists: new Map([
        ...(known?.lists ?? []),
        ...(list ? [[identifyDeclaration(list), list] as const] : []),
      ]),
      mayBeNaN: known?.mayBeNaN === true || mayBeNaN(value),
      numbers: new Set([...(known?.numbers ?? []), ...(numbers ?? [])]),
      hasOtherNumbers: known?.hasOtherNumbers === true || numbers === undefined,
    });
  }
}

/** Every number that the value can be. Nothing when only the running project knows them. */
function findNumbers(value: Value): readonly number[] | undefined {
  if (value.kind === "literal") return typeof value.value === "number" ? [value.value] : [];
  if (value.kind === "named" && value.numbers) return value.numbers;
  return findKinds(value).includes("number") ? undefined : [];
}

export function findGiven(
  given: GivenValues,
  owner: Owner,
  index: number,
): Pick<NamedValue, "can" | "list" | "mayBeNaN" | "numbers"> {
  const known = given.get(identifyParameter(owner, index));
  const { can = [], lists } = known ?? {};
  const [list, second] = lists?.values() ?? [];
  const others = [...can].filter((kind) => kind !== "missing");
  const isMixed = second !== undefined || (list !== undefined && others.length > 1);
  const isKnown = known !== undefined && known.numbers.size > 0 && !known.hasOtherNumbers;
  return {
    ...(isMixed ? { can: hideItems([...can]) } : { can: [...can], list }),
    ...(known?.mayBeNaN ? { mayBeNaN: true } : {}),
    ...(isKnown ? { numbers: [...known.numbers] } : {}),
  };
}

/** An item in one call and something else in another is an object without known properties. */
function hideItems(kinds: readonly ValueKind[]): ValueKind[] {
  return [...new Set(kinds.map((kind) => (isItem(kind) ? "object" : kind)))];
}

function isItem(kind: ValueKind): boolean {
  return kind === "item" || kind === "items";
}

/** Grows with everything that is added. */
export function measureGiven(given: GivenValues): number {
  return [...given.values()].reduce(
    (total, { can, lists, numbers, mayBeNaN, hasOtherNumbers }) =>
      total + can.size + lists.size + numbers.size + Number(mayBeNaN) + Number(hasOtherNumbers),
    0,
  );
}

function identifyParameter(owner: Owner, index: number): string {
  return `${identifyDeclaration(owner)}#${String(index)}`;
}
