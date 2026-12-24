import { identifyDeclaration } from "../../models/index.js";
import type { DataNames } from "../csharp/index.js";
import type { DataClass } from "./collect-data-classes.js";

/** Says how the C# code calls each list and counter. */
export function findDataNames(classes: readonly DataClass[]): DataNames {
  return {
    lists: new Map(
      classes.flatMap(({ lists }) =>
        lists.map(({ list, names }) => [identifyDeclaration(list), names]),
      ),
    ),
    counters: new Map(
      classes.flatMap(({ name, counters }) =>
        counters.map(({ counter, member }) => [identifyDeclaration(counter), `${name}.${member}`]),
      ),
    ),
  };
}
