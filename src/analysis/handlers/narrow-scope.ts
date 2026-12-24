import {
  type Condition,
  type NamedValue,
  type Property,
  type ValueKind,
} from "../../models/index.js";
import type { FunctionScope } from "./function-scope.js";

interface Known {
  /** A constant, a parameter, or a field of the body. */
  what: "named" | "field";
  name: string;
  isNot?: readonly ValueKind[];
  /** The only kind that is left. */
  is?: ValueKind;
}

/** What a value can be, and what it could be before a check. */
type Checked = Pick<NamedValue, "can" | "declared">;

/** After `if (!student) return ...`, the student is there. The scope then says so. */
export function narrowScope(
  scope: FunctionScope,
  condition: Condition,
  isTrue: boolean,
): FunctionScope {
  const known = findKnown(condition, isTrue);
  if (known.length === 0) return scope;
  const names = known.filter(({ what }) => what === "named");
  const narrowNamed = (value: NamedValue) => ({ ...value, ...narrow(value, value.name, names) });
  return {
    ...scope,
    kept: new Map([...scope.kept].map(([key, value]) => [key, narrowNamed(value)])),
    parameters: new Map([...scope.parameters].map(([key, value]) => [key, narrowNamed(value)])),
    checked: narrowBody(
      scope,
      known.filter(({ what }) => what === "field"),
    ),
  };
}

function narrowBody(
  { body, checked }: FunctionScope,
  known: readonly Known[],
): FunctionScope["checked"] {
  const names = new Set(known.map(({ name }) => name));
  const fields = (body?.fields ?? []).filter(({ name }) => names.has(name));
  return new Map([
    ...checked,
    ...fields.map(
      ({ name, can }) => [name, narrow(checked.get(name) ?? { can }, name, known)] as const,
    ),
  ]);
}

/** What the answer of a condition says about the values in it. */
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
  known: Omit<Known, "what" | "name">,
): Known[] {
  if (input.kind === "named") return [{ what: "named", name: input.name, ...known }];
  const isField = input.kind === "property" && isBody(input);
  return isField ? [{ what: "field", name: input.name, ...known }] : [];
}

function isBody({ of }: Property): boolean {
  return of.kind === "input" && of.from === "body";
}

function narrow(value: Checked, name: string, all: readonly Known[]): Checked {
  const known = all.filter((found) => found.name === name);
  const as = known.find(({ is }) => is !== undefined)?.is;
  const isJson = value.can.every((kind) => kind === "json");
  // JSON can be of any type, so a check of the type says the most about it.
  if (as && isJson) return { can: [as], declared: value.can };
  const isClear = value.can.every((kind) => kind === as || kind === "missing" || kind === "null");
  const isNot = known.flatMap((found) => found.isNot ?? []);
  const can = value.can.filter((kind) => (isClear ? kind === as : !isNot.includes(kind)));
  // Nothing is left when the code after the check never runs. A value without kinds says nothing.
  if (can.length === 0 || can.length === value.can.length) return value;
  // A number that can be missing has another type in C# than one that is always there.
  const isTyped = can.some((kind) => kind === "number" || kind === "boolean");
  return { can, ...(isTyped ? { declared: value.declared ?? value.can } : {}) };
}
