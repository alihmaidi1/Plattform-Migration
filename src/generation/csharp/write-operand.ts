import {
  type Condition,
  findList,
  type FunctionCall,
  type FunctionModel,
  type Input,
  isOnly,
  type ListModel,
  mayBeMissing,
  type NamedValue,
  type Operand,
  type Property,
  type Search,
  type Value,
} from "../../models/index.js";
import { writeString } from "./write-string.js";

/** What the C# code calls a list and its items. */
export interface ListNames {
  /** The class of one item, such as `Student`. */
  model: string;
  /** Where the list is, such as `StudentsData.Students`. */
  place: string;
  /** The property for each field, such as `Name` for `name`. */
  properties: ReadonlyMap<string, string>;
}

/** The C# names in the method that is being written. */
export interface Names {
  findVariable: (value: Input | NamedValue) => string;
  /** The method with its class, such as `StudentFunctions.IsKnown`. */
  findFunction: (called: FunctionModel) => string;
  findList: (list: ListModel) => ListNames;
  /** Writes the condition of a search, whose code holds operands as well. */
  writeCondition: (condition: Condition) => string;
}

/** The methods of a C# `List` that answer as those of a JavaScript array. */
const SEARCH_METHODS = { first: "Find", all: "FindAll", position: "FindIndex", any: "Exists" };

export function writeOperand(operand: Operand, names: Names): string {
  switch (operand.kind) {
    case "input":
    case "named":
      return names.findVariable(operand);
    case "field": {
      const method = operand.withoutValue === "fails" ? "GetField" : "FindField";
      return `${writeOperand(operand.of, names)}.${method}(${writeString(operand.name)})`;
    }
    case "property":
      return writeProperty(operand, names);
    case "stored":
      return names.findList(operand.list).place;
    case "search":
      return writeSearch(operand, names);
    case "count":
      return `${writeOperand(operand.of, names)}.Count`;
    case "conversion": {
      const method = operand.reads === "whole" ? "ToNumber" : "ToInteger";
      return `${writeOperand(operand.of, names)}.${method}()`;
    }
    case "call":
      return writeCall(operand, names);
  }
}

/** Counts and places are of the type `int`, but all other numbers of the project are doubles. */
export function isInt(value: Value): boolean {
  return value.kind === "count" || (value.kind === "search" && value.wanted === "position");
}

/** Writes an operand whose number is a double, also inside an `object`. */
export function writeWithDouble(operand: Operand, names: Names): string {
  return `${isInt(operand) ? "(double)" : ""}${writeOperand(operand, names)}`;
}

function writeProperty({ of, name, withoutValue }: Property, names: Names): string {
  const list = findList(of);
  const property = list && names.findList(list).properties.get(name);
  if (!property) throw new Error(`There is no C# property for ${name}`);
  // Reading a property of nothing fails in both languages, and `!` says that this is meant.
  const access = withoutValue === "missing" ? "?." : "!.";
  return `${writeOperand(of, names)}${mayBeMissing(of) ? access : "."}${property}`;
}

function writeSearch({ wanted, in: list, item, condition }: Search, names: Names): string {
  const test = `${names.findVariable(item)} => ${names.writeCondition(condition)}`;
  return `${writeOperand(list, names)}.${SEARCH_METHODS[wanted]}(${test})`;
}

function writeCall({ function: called, arguments: given }: FunctionCall, names: Names): string {
  const values = given.map((argument, index) => {
    if (typeof argument === "string") return writeString(argument);
    const parameter = called.parameters[index];
    // C# turns an int into the double of a parameter, but not into one inside an `object`.
    const isClear = parameter !== undefined && isOnly(parameter, "number", "missing", "null");
    return (isClear ? writeOperand : writeWithDouble)(argument, names);
  });
  return `${names.findFunction(called)}(${values.join(", ")})`;
}
