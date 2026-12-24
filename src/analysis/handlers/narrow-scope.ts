import { type Condition, isOnly, type NamedValue, type ValueKind } from "../../models/index.js";
import type { FunctionScope } from "./function-scope.js";

interface Known {
  name: string;
  isNot?: readonly ValueKind[];
  /** The only kind that is left. */
  is?: ValueKind;
}

/** After `if (!student) return ...`, the student is there. The scope then says so. */
export function narrowScope(
  scope: FunctionScope,
  condition: Condition,
  isTrue: boolean,
): FunctionScope {
  const known = findKnown(condition, isTrue);
  if (known.length === 0) return scope;
  return {
    ...scope,
    kept: new Map([...scope.kept].map(([key, value]) => [key, narrow(value, known)])),
    parameters: new Map([...scope.parameters].map(([key, value]) => [key, narrow(value, known)])),
  };
}

/** What the answer of a condition says about the named values in it. */
function findKnown(condition: Condition, isTrue: boolean): Known[] {
  switch (condition.kind) {
    case "not":
      return findKnown(condition.condition, !isTrue);
    case "all":
    case "any":
      // `a && b` says something about both only when it is true, and `a || b` when it is false.
      return (condition.kind === "all") === isTrue
        ? condition.conditions.flatMap((part) => findKnown(part, isTrue))
        : [];
    case "filled":
      return isTrue ? nameKnown(condition, { isNot: ["missing", "null"] }) : [];
    case "missing":
      return isTrue ? [] : nameKnown(condition, { isNot: ["missing"] });
    case "typed":
      return isTrue ? nameKnown(condition, { is: condition.as }) : [];
    case "true":
    case "equals":
    case "null":
    case "no-number":
      return [];
  }
}

function nameKnown(
  { input }: Extract<Condition, { kind: "filled" | "missing" | "typed" }>,
  known: Omit<Known, "name">,
): Known[] {
  return input.kind === "named" ? [{ name: input.name, ...known }] : [];
}

function narrow(value: NamedValue, all: readonly Known[]): NamedValue {
  const known = all.filter(({ name }) => name === value.name);
  const as = known.find(({ is }) => is !== undefined)?.is;
  // JSON can be of any type, so a check of the type says the most about it.
  if (as && isOnly(value, "json")) return { ...value, can: [as], declared: value.can };
  // A number that can be missing keeps its type `double?` in C#, whatever was asked before.
  if (value.can.some((kind) => kind === "number" || kind === "boolean")) return value;
  const isNot = known.flatMap((found) => found.isNot ?? []);
  const can = value.can.filter((kind) => !isNot.includes(kind));
  // Nothing is left when the code after the check never runs. A value without kinds says nothing.
  return can.length === 0 ? value : { ...value, can };
}
