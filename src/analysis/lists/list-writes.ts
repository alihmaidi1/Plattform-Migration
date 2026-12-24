import {
  findLiteralKind,
  identifyDeclaration,
  type JsonValue,
  type RecordField,
  type ListModel,
  type ValueKind,
} from "../../models/index.js";

export interface Written {
  can: readonly ValueKind[];
  mayBeNaN: boolean;
}

export type WrittenFields = ReadonlyMap<string, Written>;

interface Writes {
  /** The fields of each new item, by the place of its code. */
  items: Map<string, WrittenFields>;
  /** What single fields get, by the place of the code and the field. */
  fields: Map<string, WrittenFields>;
}

/** What the routes write into each list. Filled while they are read. */
export type ListWrites = Map<string, Writes>;

type Owner = Pick<ListModel, "name" | "source">;

/** Remembers what the code at this place writes: a whole item, or fields of an item. */
export function addWrite(
  all: ListWrites,
  owner: Owner,
  { place, what, fields }: { place: string; what: keyof Writes; fields: WrittenFields },
): void {
  const id = identifyDeclaration(owner);
  const writes: Writes = all.get(id) ?? { items: new Map(), fields: new Map() };
  all.set(id, writes);
  const known = writes[what].get(place) ?? new Map<string, Written>();
  const names = new Set([...known.keys(), ...fields.keys()]);
  const joined = [...names].map((name) => {
    return [name, joinWritten([known.get(name), fields.get(name)])] as const;
  });
  writes[what].set(place, new Map(joined));
}

function joinWritten(all: readonly (Written | undefined)[]): Written {
  const found = all.filter((written) => written !== undefined);
  return {
    can: [...new Set(found.flatMap(({ can }) => can))],
    mayBeNaN: found.some((written) => written.mayBeNaN),
  };
}

/** Grows with everything that is added. */
export function measureWrites(all: ListWrites): number {
  const places = [...all.values()].flatMap(({ items, fields }) => [
    ...items.values(),
    ...fields.values(),
  ]);
  const fields = places.flatMap((written) => [...written.values()]);
  return fields.reduce(
    (total, { can, mayBeNaN }) => total + 1 + can.length + Number(mayBeNaN),
    places.length,
  );
}

/** Every field that an item can have, with everything that it can be. */
export function findFields(
  items: readonly Readonly<Record<string, JsonValue>>[],
  writes: Writes | undefined,
): RecordField[] {
  const starts = items.map(findLiteralFields);
  const records = [...starts, ...(writes?.items.values() ?? [])];
  const changes = [...(writes?.fields.values() ?? [])];
  const names = new Set([...records, ...changes].flatMap((written) => [...written.keys()]));
  return [...names].map((name) => {
    const given = records.map((written) => written.get(name) ?? MISSING);
    const { can, mayBeNaN } = joinWritten([...given, ...changes.map((write) => write.get(name))]);
    return { name, can: joinKinds(can), ...(mayBeNaN ? { mayBeNaN } : {}) };
  });
}

const MISSING: Written = { can: ["missing"], mayBeNaN: false };

function findLiteralFields(item: Readonly<Record<string, JsonValue>>): WrittenFields {
  return new Map(
    Object.entries(item).map(([name, value]) => [
      name,
      { can: [findLiteralKind(value)], mayBeNaN: false },
    ]),
  );
}

/** A value of a request can be all of these already, so its kind says it alone. */
function joinKinds(kinds: readonly ValueKind[]): ValueKind[] {
  return kinds.includes("json")
    ? kinds.filter((kind) => kind === "json" || kind === "object")
    : [...kinds];
}
