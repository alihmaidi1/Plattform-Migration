import {
  type Condition,
  type CounterModel,
  findRecord,
  type FunctionCall,
  type FunctionModel,
  type Input,
  isOnly,
  isOperand,
  type ListModel,
  mayBeMissing,
  type NamedValue,
  type Operand,
  type Property,
  type RecordModel,
  type Search,
  type Value,
} from "../../models/index.js";
import { findPassedInputs } from "../behavior/index.js";
import { writeDouble, writeNumber } from "./write-number.js";
import { writeType } from "./write-type.js";
import { writeString } from "./write-string.js";

const ON_ONE_LINE: Place = { indent: "", before: "" };

/** What the C# code calls a record and its fields. */
export interface RecordNames {
  /** The class, such as `Student`. */
  model: string;
  /** The property for each field, such as `Name` for `name`. */
  properties: ReadonlyMap<string, string>;
}

/** What the C# code calls a list and its items. */
export interface ListNames extends RecordNames {
  /** Where the list is, such as `StudentsData.Students`. */
  place: string;
}

/** Where the lists and counters of the project are. Both are found by `identifyDeclaration`. */
export interface DataNames {
  lists: ReadonlyMap<string, ListNames>;
  /** Such as `StudentsData.NextId`. */
  counters: ReadonlyMap<string, string>;
}

/** Where a value starts. */
export interface Place {
  /** The spaces in front of its later lines. */
  indent: string;
  /** The code in front of the value on its first line. */
  before: string;
}

/** The C# names in the method that is being written. */
export interface Names {
  findVariable: (value: Input | NamedValue) => string;
  /** Whether the code stands in a controller, or in a function that gets the request. */
  isAction: boolean;
  /** The method with its class, such as `StudentFunctions.IsKnown`. */
  findFunction: (called: FunctionModel) => string;
  findList: (list: ListModel) => ListNames;
  /** The class of an item of a list or of a request body. */
  findRecord: (record: RecordModel) => RecordNames;
  findCounter: (counter: CounterModel) => string;
  /** Writes the condition of a search, whose code holds operands as well. */
  writeCondition: (condition: Condition) => string;
  /** Writes an argument that is no operand. */
  writeValue: (value: Value, place: Place) => string;
}

/** The methods of a C# `List` that answer as those of a JavaScript array. */
const SEARCH_METHODS = { first: "Find", all: "FindAll", position: "FindIndex", any: "Exists" };

export function writeOperand(operand: Operand, names: Names): string {
  if (isListOperand(operand)) return writeListOperand(operand, names);
  switch (operand.kind) {
    case "input":
      return names.findVariable(operand);
    case "named": {
      const variable = names.findVariable(operand);
      if (isNarrowed(operand)) return `${variable}.Value`;
      // The check of the type came before, but the variable still is an object.
      return operand.declared ? `(${writeType(operand.can)})${variable}` : variable;
    }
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
      return `${writeTarget(operand.of, names)}.${method}()`;
    }
    case "call":
      return writeCall(operand, names);
  }
}

type ListOperand = Extract<Operand, { kind: "at" | "take" | "counter" | "next" | "sum" }>;

function isListOperand(operand: Operand): operand is ListOperand {
  return ["at", "take", "counter", "next", "sum"].includes(operand.kind);
}

/** Writes the places of a list and the numbers that make new IDs. */
function writeListOperand(operand: ListOperand, names: Names): string {
  switch (operand.kind) {
    case "at":
      return `${writeOperand(operand.in, names)}.At(${writeOperand(operand.index, names)})`;
    case "take":
      return `${writeOperand(operand.in, names)}.Splice(${writeOperand(operand.index, names)})`;
    case "counter":
      return names.findCounter(operand.counter);
    case "next": {
      const counter = names.findCounter(operand.counter);
      return operand.gives === "before" ? `${counter}++` : `++${counter}`;
    }
    case "sum": {
      const sign = operand.add < 0 ? "-" : "+";
      return `${writeOperand(operand.of, names)} ${sign} ${writeNumber(Math.abs(operand.add))}`;
    }
  }
}

/** Every method for texts takes an object, too, so it needs no other type in front. */
function writeTarget(operand: Operand, names: Names): string {
  return operand.kind === "named" ? names.findVariable(operand) : writeOperand(operand, names);
}

/** Counts and places are of the type `int`, but all other numbers of the project are doubles. */
export function isInt(value: Value): boolean {
  if (value.kind === "sum") return isInt(value.of) && Number.isInteger(value.add);
  return value.kind === "count" || (value.kind === "search" && value.wanted === "position");
}

/** Writes an operand whose number is a double, also inside an `object`. */
export function writeWithDouble(operand: Operand, names: Names): string {
  const code = writeOperand(operand, names);
  if (!isInt(operand)) return code;
  return operand.kind === "sum" ? `(double)(${code})` : `(double)${code}`;
}

/** True for a number or an answer after a check that it is there, where C# still says `double?`. */
function isNarrowed({ declared = [] }: NamedValue | Property): boolean {
  return ["double?", "bool?"].includes(writeType(declared));
}

function writeProperty(read: Property, names: Names): string {
  const { of, name, withoutValue } = read;
  const record = findRecord(of);
  const property = record && names.findRecord(record).properties.get(name);
  if (!property) throw new Error(`There is no C# property for ${name}`);
  // Reading a property of nothing fails in both languages, and `!` says that this is meant.
  const access = withoutValue === "missing" ? "?." : "!.";
  const end = isNarrowed(read) ? ".Value" : "";
  return `${writeOperand(of, names)}${mayBeMissing(of) ? access : "."}${property}${end}`;
}

function writeSearch({ wanted, in: list, item, condition }: Search, names: Names): string {
  const test = `${names.findVariable(item)} => ${names.writeCondition(condition)}`;
  return `${writeOperand(list, names)}.${SEARCH_METHODS[wanted]}(${test})`;
}

/** Calls a function with the request, the values that it reads from it, and its arguments. */
export function writeCall(
  { function: called, arguments: given }: FunctionCall,
  names: Names,
  place = ON_ONE_LINE,
): string {
  const request = called.getsRequest
    ? [
        names.isAction ? "Request" : "request",
        ...findPassedInputs(called.steps).map((input) => names.findVariable(input)),
      ]
    : [];
  const start = `${names.findFunction(called)}(`;
  const before = `${place.before}${start}`;
  const values = given.map((argument, index) =>
    writeArgument(argument, called.parameters[index], names, { ...place, before }),
  );
  return `${start}${[...request, ...values].join(", ")})`;
}

function writeArgument(
  argument: Value,
  parameter: NamedValue | undefined,
  names: Names,
  place: Place,
): string {
  // C# turns an int into the double of a parameter, but not into one inside an `object`.
  const isClear = parameter !== undefined && isOnly(parameter, "number", "missing", "null");
  if (isOperand(argument)) return (isClear ? writeOperand : writeWithDouble)(argument, names);
  if (!isClear && argument.kind === "literal" && typeof argument.value === "number") {
    return writeDouble(argument.value);
  }
  return names.writeValue(argument, place);
}
