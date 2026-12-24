import type ts from "typescript";
import type {
  Condition,
  FunctionCall,
  FunctionModel,
  ListModel,
  NamedValue,
  Operand,
  Property,
  RecordModel,
} from "../../models/index.js";
import type { addWrite } from "../lists/index.js";
import type { Result } from "../problems/index.js";
import type { SourceProject } from "../project/index.js";
import type { ListUse } from "./read-known-list.js";
import type { FoundFunction, FunctionNode } from "./find-function.js";

/** What an argument is for the called function: the `req` or the `res` of the caller, or a value. */
export type ArgumentRole = "request" | "response" | "value";

/** What one call gives to a function. */
export interface GivenArguments {
  /** One for each parameter. */
  roles: readonly ArgumentRole[];
  /** Only those that are neither the request nor the response. */
  values: FunctionCall["arguments"];
}

/** What the names inside one function stand for. */
export interface FunctionScope {
  owner: FunctionNode;
  /** Missing in a function that gets no request, as `response` is in one that gets no response. */
  request: ts.Symbol | undefined;
  response: ts.Symbol | undefined;
  /** The function that lets the request go on. Missing where nothing comes next. */
  next: ts.Symbol | undefined;
  /** True when the project reads JSON bodies before this function runs. */
  hasBody: boolean;
  /** The fields of the body, when they are known. */
  body: RecordModel | undefined;
  /** What checks have said about fields of that body, by their names. */
  checked: ReadonlyMap<string, Pick<Property, "can" | "declared">>;
  /** The names of the parameters in the path of the route. `any` when several routes can call it. */
  pathParameters: readonly string[] | "any";
  /** The parameters that hold a value. */
  parameters: ReadonlyMap<ts.Symbol, NamedValue>;
  /** The constants whose values a step has stored. Filled while the function is read. */
  kept: Map<ts.Node, NamedValue>;
  project: SourceProject;
  /** Reads the list that a name stands for. Nothing for any other name. */
  readList: (name: ts.Expression, use: ListUse) => Result<ListModel> | undefined;
  readOperand: (node: ts.Expression, scope: FunctionScope) => Result<Operand> | undefined;
  /** Remembers what this code writes into a list, which decides the types of its fields. */
  addWrite: (
    list: ListModel,
    write: Omit<Parameters<typeof addWrite>[2], "place">,
    at: ts.Node,
  ) => void;
  /** Reads the condition of a search, whose code uses operands as well. */
  readCondition: (expression: ts.Expression, scope: FunctionScope) => Result<Condition>;
  /** Reads a function that this one calls with these values. */
  readFunction: (found: FoundFunction, given: GivenArguments) => Result<FunctionModel>;
}
