import type ts from "typescript";
import type {
  Condition,
  FunctionCall,
  FunctionModel,
  ListModel,
  NamedValue,
} from "../../models/index.js";
import type { Result } from "../problems/index.js";
import type { SourceProject } from "../project/index.js";
import type { FoundFunction, FunctionNode } from "./find-function.js";

/** What the names inside one function stand for. */
export interface FunctionScope {
  owner: FunctionNode;
  /** Missing in a function that is not the handler of a route. */
  request: ts.Symbol | undefined;
  response: ts.Symbol | undefined;
  /** True when the project reads JSON bodies before this function runs. */
  hasBody: boolean;
  /** The names of the parameters in the path of the route. */
  pathParameters: readonly string[];
  /** The parameters of a function that is not a handler. */
  parameters: ReadonlyMap<ts.Symbol, NamedValue>;
  /** The constants whose values a step has stored. Filled while the function is read. */
  kept: Map<ts.Node, NamedValue>;
  project: SourceProject;
  /** Reads the list that a name stands for. Nothing for any other name. */
  readList: (name: ts.Expression) => Result<ListModel> | undefined;
  /** Reads the condition of a search, whose code uses operands as well. */
  readCondition: (expression: ts.Expression, scope: FunctionScope) => Result<Condition>;
  /** Reads a function that this one calls with these values. */
  readFunction: (found: FoundFunction, values: FunctionCall["arguments"]) => Result<FunctionModel>;
}
