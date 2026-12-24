import {
  type Condition,
  findAllSteps,
  findConditions,
  findKinds,
  findList,
  findLiteralKind,
  findValues,
  identifyDeclaration,
  type ListModel,
  type Scalar,
  type Step,
  type Value,
  type ValueKind,
} from "../../models/index.js";
import type { Owner } from "./collect-owners.js";
import type { BodyPart, Tracer } from "./create-tracer.js";

type Kinds = ReadonlySet<ValueKind>;

/** The types that the code expects of a field of a body, by the function that gets the body. */
export type FieldTypes = (receiver: Owner, field: string) => Kinds;

/** A field that has to be of this kind for the code to make sense. */
interface Expected {
  parts: readonly BodyPart[];
  kind: ValueKind | undefined;
}

/**
 * Finds what the code itself says about the type of each field: a check with `typeof`, a comparison,
 * and a list that gets the field where it holds one type only.
 */
export function findFieldTypes(all: readonly Owner[], trace: Tracer): FieldTypes {
  const writes = all.flatMap((owner) =>
    findWrites(owner.steps).map((write) => ({ ...write, parts: trace(write.value, owner) })),
  );
  const expected = [
    ...all.flatMap((owner) =>
      findConditions(owner.steps).flatMap((condition) => findAsked(condition, owner, trace)),
    ),
    ...writes.map(({ list, name, parts }) => ({ parts, kind: findStoredKind(list, name, writes) })),
  ];
  const types = new Map<Owner, Map<string, Set<ValueKind>>>();
  for (const { parts, kind } of expected) {
    for (const { receiver, field } of kind ? parts : []) {
      if (!kind || field === undefined) continue;
      const fields = types.get(receiver) ?? new Map<string, Set<ValueKind>>();
      types.set(receiver, fields.set(field, new Set([...(fields.get(field) ?? []), kind])));
    }
  }
  return (receiver, field) => types.get(receiver)?.get(field) ?? new Set();
}

function findAsked(condition: Condition, owner: Owner, trace: Tracer): Expected[] {
  if (condition.kind === "typed") {
    return [{ parts: trace(condition.input, owner), kind: condition.as }];
  }
  if (condition.kind !== "equals") return [];
  const { input, to } = condition;
  const asked = { parts: trace(input, owner), kind: findOnlyKind(findComparedKinds(to)) };
  if (typeof to !== "object") return [asked];
  return [asked, { parts: trace(to, owner), kind: findOnlyKind(findKinds(input)) }];
}

function findComparedKinds(to: Scalar | Value): readonly ValueKind[] {
  return typeof to === "object" ? findKinds(to) : [findLiteralKind(to)];
}

interface Write {
  list: ListModel;
  name: string;
  value: Value;
}

function findWrites(steps: readonly Step[]): Write[] {
  const added = findValues(steps).flatMap((value) =>
    value.kind === "new-item"
      ? Object.entries(value.fields).map(([name, field]) => ({
          list: value.list,
          name,
          value: field,
        }))
      : [],
  );
  const changed = findAllSteps(steps).flatMap((step) => {
    const list = step.kind === "set" ? findList(step.of) : undefined;
    return step.kind === "set" && list ? [{ list, name: step.name, value: step.value }] : [];
  });
  return [...added, ...changed];
}

/** The type of a field in a list, from everything that does not come from a body itself. */
function findStoredKind(
  list: ListModel,
  name: string,
  writes: readonly (Write & { parts: readonly BodyPart[] })[],
): ValueKind | undefined {
  const id = identifyDeclaration(list);
  const written = writes.filter(
    (write) =>
      write.name === name && write.parts.length === 0 && identifyDeclaration(write.list) === id,
  );
  const starts = list.items.flatMap((item) =>
    name in item ? [findLiteralKind(item[name] ?? null)] : [],
  );
  return findOnlyKind([...starts, ...written.flatMap(({ value }) => findKinds(value))]);
}

/** The type, when there is only one that a field of a class can have. */
function findOnlyKind(kinds: readonly ValueKind[]): ValueKind | undefined {
  const [kind, second] = new Set(kinds.filter((found) => found !== "missing" && found !== "null"));
  const isScalar = kind === "text" || kind === "number" || kind === "boolean";
  return isScalar && !second ? kind : undefined;
}
