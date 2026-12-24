import { type FunctionModel, identifyDeclaration } from "../../models/index.js";
import type { Variable } from "../names/index.js";
import { writePropertyName } from "./property-names.js";
import { writeCondition } from "./write-condition.js";
import type { DataNames, Names, RecordNames } from "./write-operand.js";
import { writeValue } from "./write-value.js";

/** The C# method for each function, such as `StudentFunctions.IsKnown`, by `identifyDeclaration`. */
export type MethodNames = ReadonlyMap<string, string>;

/** The names that the whole project shares. */
export interface ProjectNames extends DataNames {
  methods: MethodNames;
  /** The class for each request body whose fields are known, by `identifyDeclaration`. */
  bodies: ReadonlyMap<string, RecordNames>;
}

/** Looks up the names for one method. A name that is not there is a fault of the engine. */
export function createNames(
  variables: readonly Variable[],
  { methods, lists, counters, bodies }: ProjectNames,
  isAction = false,
): Names {
  const names: Names = {
    isAction,
    findVariable: (wanted) => {
      const found = variables.find(({ value }) => isSame(value, wanted));
      if (!found) throw new Error(`The C# method has no variable for ${wanted.name}`);
      return writePropertyName(found.name);
    },
    findFunction: (called) => findMethod(called, methods),
    findList: (list) => {
      const found = lists.get(identifyDeclaration(list));
      if (!found) throw new Error(`There is no C# list for ${list.name}`);
      return found;
    },
    findRecord: (record) => {
      const id = identifyDeclaration(record);
      const found = lists.get(id) ?? bodies.get(id);
      if (!found) throw new Error(`There is no C# class for ${record.name}`);
      return found;
    },
    findCounter: (counter) => {
      const place = counters.get(identifyDeclaration(counter));
      if (place === undefined) throw new Error(`There is no C# counter for ${counter.name}`);
      return place;
    },
    writeCondition: (condition) => writeCondition(condition, names),
    writeValue: (value, place) => writeValue(value, place, names),
  };
  return names;
}

/** The C# method for a function. One that is not there is a fault of the engine. */
export function findMethod(called: FunctionModel, methods: MethodNames): string {
  const method = methods.get(identifyDeclaration(called));
  if (method === undefined) throw new Error(`There is no C# method for ${called.name}`);
  return method;
}

function isSame(one: Variable["value"], other: Variable["value"]): boolean {
  const from = one.kind === "input" ? one.from : one.kind;
  return from === (other.kind === "input" ? other.from : other.kind) && one.name === other.name;
}
