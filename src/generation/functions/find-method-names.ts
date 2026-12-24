import { identifyDeclaration } from "../../models/index.js";
import type { MethodNames } from "../csharp/index.js";
import type { FunctionClass } from "./collect-function-classes.js";

/** Says which C# method stands for each function. */
export function findMethodNames(classes: readonly FunctionClass[]): MethodNames {
  return new Map(
    classes.flatMap(({ name, functions }) =>
      functions.map(({ called, method }) => [identifyDeclaration(called), `${name}.${method}`]),
    ),
  );
}
