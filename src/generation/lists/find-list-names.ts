import { identifyDeclaration } from "../../models/index.js";
import type { ProjectNames } from "../csharp/index.js";
import type { DataClass } from "./collect-data-classes.js";

/** Says how the C# code calls each list. */
export function findListNames(classes: readonly DataClass[]): ProjectNames["lists"] {
  return new Map(
    classes.flatMap(({ lists }) =>
      lists.map(({ list, names }) => [identifyDeclaration(list), names]),
    ),
  );
}
