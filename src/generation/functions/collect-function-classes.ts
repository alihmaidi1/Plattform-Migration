import { findFunctions, type FunctionModel, sortBySource, type Step } from "../../models/index.js";
import { findFreeName, nameFunctionClass, nameFunctions } from "../names/index.js";

/** The functions of one source file, which become one C# class. */
export interface FunctionClass {
  name: string;
  functions: { called: FunctionModel; method: string }[];
}

/** Puts the functions that the project needs into a class for each source file. */
export function collectFunctionClasses(
  project: string,
  steps: readonly Step[],
  dataClasses: readonly string[],
): FunctionClass[] {
  const functions = sortBySource(findFunctions(steps));
  // C# would take a class with the name of the project for the namespace.
  const taken = new Set([project.toLowerCase()]);
  return [...Map.groupBy(functions, ({ source }) => source.file)].map(([file, group]) => {
    // Windows cannot hold two files whose names differ only in case.
    const name = findFreeName(nameFunctionClass(file), (free) => taken.has(free.toLowerCase()));
    taken.add(name.toLowerCase());
    return { name, functions: nameFunctions(name, group, dataClasses) };
  });
}
