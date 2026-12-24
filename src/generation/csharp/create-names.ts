import { identifyFunction } from "../../models/index.js";
import type { Variable } from "../names/index.js";
import { writePropertyName } from "./property-names.js";
import type { Names } from "./write-operand.js";

/** The C# method for each function, such as `StudentFunctions.IsKnown`, by `identifyFunction`. */
export type MethodNames = ReadonlyMap<string, string>;

/** Looks up the names for one method. A name that is not there is a fault of the engine. */
export function createNames(variables: readonly Variable[], methods: MethodNames): Names {
  return {
    findVariable: (wanted) => {
      const found = variables.find(({ value }) => isSame(value, wanted));
      if (!found) throw new Error(`The C# method has no variable for ${wanted.name}`);
      return writePropertyName(found.name);
    },
    findFunction: (called) => {
      const method = methods.get(identifyFunction(called));
      if (method === undefined) throw new Error(`There is no C# method for ${called.name}`);
      return method;
    },
  };
}

function isSame(one: Variable["value"], other: Variable["value"]): boolean {
  const from = one.kind === "input" ? one.from : one.kind;
  return from === (other.kind === "input" ? other.from : other.kind) && one.name === other.name;
}
