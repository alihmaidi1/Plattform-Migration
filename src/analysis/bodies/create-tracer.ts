import { isDeepStrictEqual } from "node:util";
import {
  findAllSteps,
  findResults,
  findValues,
  type FunctionModel,
  type Step,
  type Value,
} from "../../models/index.js";
import type { Owner, Owners } from "./collect-owners.js";

/** The body that a function gets with its request, or one field of it. */
export interface BodyPart {
  /** The function that gets the request. */
  receiver: Owner;
  /** Missing for the whole body. */
  field?: string;
  /** True for something inside a field, such as `body.address.city`. */
  isInside?: true;
}

/** Finds which parts of a body a value of this function can be. */
export type Tracer = (value: Value, owner: Owner) => readonly BodyPart[];

/** A value on the way back to the body, with what was read of it. */
interface Origin extends Pick<BodyPart, "field" | "isInside"> {
  value: Value;
  owner: Owner;
}

/** Follows a value back through constants, parameters and results of functions. */
export function createTracer(owners: Owners): Tracer {
  const given = findGivenValues(owners);
  const findOrigins = ({ value, owner, ...read }: Origin): Origin[] => {
    if (value.kind === "field") {
      return [{ value: value.of, owner, field: value.name, ...(read.field && INSIDE) }];
    }
    if (value.kind === "named") {
      const stored = findStored(owner.steps, value.name).map((found) => ({ value: found, owner }));
      return [...stored, ...(given.get(owner)?.get(value.name) ?? [])].map((origin) => ({
        ...read,
        ...origin,
      }));
    }
    const called = value.kind === "call" ? owners.findCalled(value.function) : undefined;
    if (!called) return [];
    return findResults(called.steps).map((result) => ({ ...read, value: result, owner: called }));
  };
  return (value, owner) => {
    const origins: Origin[] = [{ value, owner }];
    const seen = new Map<Value, Origin[]>();
    // In f(f(x)), the parameter of f leads back to itself.
    const isNew = (origin: Origin) => {
      const known = seen.get(origin.value) ?? [];
      seen.set(origin.value, [...known, origin]);
      return !known.some((other) => isDeepStrictEqual(readOf(other), readOf(origin)));
    };
    for (const origin of origins) origins.push(...findOrigins(origin).filter(isNew));
    return origins
      .filter((origin) => origin.value.kind === "input" && origin.value.from === "body")
      .map((origin) => ({ receiver: origin.owner, ...readOf(origin) }));
  };
}

const INSIDE = { isInside: true } as const;

function readOf({ field, isInside }: Origin): Pick<BodyPart, "field" | "isInside"> {
  return { ...(field === undefined ? {} : { field }), ...(isInside && INSIDE) };
}

type Given = Map<string, { value: Value; owner: Owner }[]>;

/** What each parameter gets, over all calls. */
function findGivenValues({ all, findCalled }: Owners): ReadonlyMap<Owner, Given> {
  const given = new Map<Owner, Given>();
  for (const giver of all) {
    for (const call of findValues(giver.steps)) {
      const called = call.kind === "call" ? findCalled(call.function) : undefined;
      if (call.kind !== "call" || !called) continue;
      const values: Given = given.get(called) ?? new Map<string, []>();
      given.set(called, values);
      for (const [index, value] of call.arguments.entries()) {
        const name = nameParameter(call.function, index);
        values.set(name, [...(values.get(name) ?? []), { value, owner: giver }]);
      }
    }
  }
  return given;
}

function nameParameter({ parameters }: FunctionModel, index: number): string {
  return parameters[index]?.name ?? "";
}

function findStored(steps: readonly Step[], name: string): Value[] {
  return findAllSteps(steps).flatMap((step) =>
    step.kind === "keep" && step.name === name ? [step.value] : [],
  );
}
