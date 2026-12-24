import type ts from "typescript";
import type { FunctionModel, NamedValue } from "../../models/index.js";
import type { Result } from "../problems/index.js";
import type { SourceProject } from "../project/index.js";
import type { FoundFunction, FunctionNode } from "./find-function.js";

/** What the names inside one function stand for. */
export interface FunctionScope {
  owner: FunctionNode;
  /** Missing in a function that is not the handler of a route. */
  request: ts.Symbol | undefined;
  response: ts.Symbol | undefined;
  /** The names of the parameters in the path of the route. */
  pathParameters: readonly string[];
  /** The parameters of a function that is not a handler. */
  parameters: ReadonlyMap<ts.Symbol, NamedValue>;
  project: SourceProject;
  /** Reads a function that this one calls. */
  readFunction: (found: FoundFunction) => Result<FunctionModel>;
}
