import type { FunctionCall } from "../../models/index.js";
import { findPathReads } from "../behavior/index.js";
import type { Names } from "./write-operand.js";

/** Calls a function that answers requests, with the request and the values of the path it reads. */
export function writeAsk({ function: asked }: FunctionCall, request: string, names: Names): string {
  const values = findPathReads(asked.steps).map((input) => names.findVariable(input));
  return `${names.findFunction(asked)}(${[request, ...values].join(", ")})`;
}
