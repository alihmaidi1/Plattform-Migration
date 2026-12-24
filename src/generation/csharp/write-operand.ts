import type { FunctionModel, Input, NamedValue, Operand } from "../../models/index.js";
import { writeString } from "./write-string.js";

/** The C# names in the method that is being written. */
export interface Names {
  findVariable: (value: Input | NamedValue) => string;
  /** The method with its class, such as `StudentFunctions.IsKnown`. */
  findFunction: (called: FunctionModel) => string;
}

export function writeOperand(operand: Operand, names: Names): string {
  if (operand.kind === "field") {
    const method = operand.withoutValue === "fails" ? "GetField" : "FindField";
    return `${writeOperand(operand.of, names)}.${method}(${writeString(operand.name)})`;
  }
  if (operand.kind !== "call") return names.findVariable(operand);
  const values = operand.arguments.map((argument) =>
    typeof argument === "string" ? writeString(argument) : writeOperand(argument, names),
  );
  return `${names.findFunction(operand.function)}(${values.join(", ")})`;
}
