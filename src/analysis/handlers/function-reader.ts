import type { FunctionModel } from "../../models/index.js";
import type { ListWrites } from "../lists/index.js";
import type { Result } from "../problems/index.js";
import type { SourceProject } from "../project/index.js";
import type { FunctionNode } from "./find-function.js";
import type { GivenValues } from "./given-values.js";
import type { KnownLists } from "./read-known-list.js";

/** What reading a function needs besides the function itself. */
export interface FunctionReader {
  project: SourceProject;
  /** Filled while calls are read, also those of routes that are not converted. */
  given: GivenValues;
  /** Filled while lists are read, so that each one is read once. */
  lists: KnownLists;
  /** Filled while routes are read, also by those that are not converted. */
  writes: ListWrites;
  /** True when the project reads JSON bodies. */
  hasBody: boolean;
  /** Filled while functions are read, so that each one is read once. */
  known: Map<FunctionNode, Result<FunctionModel>>;
  /** The same for functions that answer a request or let it go on. */
  knownMiddleware: Map<FunctionNode, Result<FunctionModel>>;
}
