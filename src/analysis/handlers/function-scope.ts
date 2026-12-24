import type ts from "typescript";
import type {
  Condition,
  FunctionCall,
  FunctionModel,
  ListModel,
  NamedValue,
  Operand,
} from "../../models/index.js";
import type { addWrite } from "../lists/index.js";
import type { Result } from "../problems/index.js";
import type { SourceProject } from "../project/index.js";
import type { ListUse } from "./read-known-list.js";
import type { FoundFunction, FunctionNode } from "./find-function.js";

/** What the names inside one function stand for. */
export interface FunctionScope {
  owner: FunctionNode;
  /** Missing in a function that Express does not call itself. */
  request: ts.Symbol | undefined;
  response: ts.Symbol | undefined;
  /** The function that lets the request go on. Missing where nothing comes next. */
  next: ts.Symbol | undefined;
  /** True when the project reads JSON bodies before this function runs. */
  hasBody: boolean;
  /** The names of the parameters in the path of the route. `any` when several routes can call it. */
  pathParameters: readonly string[] | "any";
  /** The parameters of a function that Express does not call itself. */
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
  readFunction: (found: FoundFunction, values: FunctionCall["arguments"]) => Result<FunctionModel>;
}
