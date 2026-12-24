import { findConditions, findValues, type Value } from "../../models/index.js";
import type { Owner } from "./collect-owners.js";
import type { BodyPart, Tracer } from "./create-tracer.js";

/** What the project does with the bodies that one function gets. */
export interface BodyUses {
  /** The names of the fields, in the order of the code. */
  fields: Set<string>;
  /** Whether it also uses what no list of fields can say, such as the body as a whole. */
  hasOthers: boolean;
}

/** Finds how the project uses each body, by the function that gets it with its request. */
export function findBodyUses(all: readonly Owner[], trace: Tracer): ReadonlyMap<Owner, BodyUses> {
  const parts = all.flatMap((owner) =>
    findValues(owner.steps)
      .filter(({ kind }) => kind === "field")
      .flatMap((value) => trace(value, owner)),
  );
  const others = new Set([
    ...parts.filter(({ isInside }) => isInside).map(({ receiver }) => receiver),
    ...all.flatMap((owner) => findOtherReceivers(owner, trace)),
  ]);
  return new Map(
    all.map((receiver) => {
      const own = parts.filter((part) => part.receiver === receiver);
      const fields = new Set(own.flatMap(({ field }) => field ?? []));
      return [receiver, { fields, hasOthers: others.has(receiver) }];
    }),
  );
}

/** Who got the bodies that this function sends, stores, asks for, compares with null or does without. */
function findOtherReceivers(owner: Owner, trace: Tracer): Owner[] {
  const values = findValues(owner.steps);
  const traceAll = (all: readonly Value[]) => all.flatMap((value) => trace(value, owner));
  const nulls = findConditions(owner.steps).flatMap((condition) =>
    condition.kind === "null" ? [condition.input] : [],
  );
  // `req.body?.name` works without a body, which ASP.NET Core refuses.
  const optional = values.flatMap((value) =>
    value.kind === "field" && value.withoutValue === "missing" ? [value.of] : [],
  );
  return [
    ...findWholeUses(values, traceAll),
    ...traceAll(nulls).map(({ receiver }) => receiver),
    ...traceAll(optional).flatMap(({ receiver, field }) => (field === undefined ? receiver : [])),
  ];
}

/** Who got the bodies that are used in another way than to read a field or to call a function. */
function findWholeUses(
  values: readonly Value[],
  traceAll: (all: readonly Value[]) => BodyPart[],
): Owner[] {
  const count = (all: readonly Value[]) =>
    Map.groupBy(
      traceAll(all).filter(({ field }) => field === undefined),
      ({ receiver }) => receiver,
    );
  const uses = count(values.filter(({ kind }) => kind === "input" || kind === "named"));
  const plainUses = count(
    values.flatMap(findPlainUses).filter(({ kind }) => kind === "input" || kind === "named"),
  );
  return [...uses].flatMap(([receiver, all]) =>
    all.length > (plainUses.get(receiver)?.length ?? 0) ? [receiver] : [],
  );
}

function findPlainUses(value: Value): Value[] {
  if (value.kind === "field") return [value.of];
  return value.kind === "call" ? value.arguments : [];
}
