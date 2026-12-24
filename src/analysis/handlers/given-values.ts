import {
  findKinds,
  findRecord,
  type FunctionCall,
  type FunctionModel,
  identifyDeclaration,
  mayBeNaN,
  type NamedValue,
  type RecordModel,
  type Value,
  type ValueKind,
} from "../../models/index.js";

type Owner = Pick<FunctionModel, "name" | "source">;

interface Given {
  can: ReadonlySet<ValueKind>;
  /** By the ID of the record, because a list is read again with other fields. */
  records: ReadonlyMap<string, RecordModel>;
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
    const record = findRecord(value);
    const numbers = findNumbers(value);
    given.set(parameter, {
      can: new Set([...(known?.can ?? []), ...findKinds(value)]),
      records: new Map([
        ...(known?.records ?? []),
        ...(record ? [[identifyDeclaration(record), record] as const] : []),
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
): Pick<NamedValue, "can" | "record" | "mayBeNaN" | "numbers"> {
  const known = given.get(identifyParameter(owner, index));
  const { can = [], records } = known ?? {};
  const [record, second] = records?.values() ?? [];
  const others = [...can].filter((kind) => kind !== "missing");
  const isMixed = second !== undefined || (record !== undefined && others.length > 1);
  const isKnown = known !== undefined && known.numbers.size > 0 && !known.hasOtherNumbers;
  return {
    ...(isMixed ? { can: hideItems([...can]) } : { can: [...can], record }),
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
    (total, { can, records, numbers, mayBeNaN, hasOtherNumbers }) =>
      total + can.size + records.size + numbers.size + Number(mayBeNaN) + Number(hasOtherNumbers),
    0,
  );
}

function identifyParameter(owner: Owner, index: number): string {
  return `${identifyDeclaration(owner)}#${String(index)}`;
}
