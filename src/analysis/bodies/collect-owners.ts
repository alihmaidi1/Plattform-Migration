import { type FunctionModel, identifyDeclaration, type Step } from "../../models/index.js";
import type { FunctionNode } from "../handlers/index.js";

/** The function of a route, or one that the project calls, with everything that it does. */
export interface Owner {
  node: FunctionNode;
  steps: readonly Step[];
}

/** Every function that was read. */
export interface Owners {
  all: readonly Owner[];
  findCalled: (called: FunctionModel) => Owner | undefined;
}

/** Puts the functions of the routes, which can share one, before those that they call. */
export function collectOwners(
  handlers: readonly Owner[],
  functions: ReadonlyMap<FunctionNode, FunctionModel>,
): Owners {
  const called = new Map(
    [...functions].map(([node, { name, source, steps }]) => [
      identifyDeclaration({ name, source }),
      { node, steps },
    ]),
  );
  return {
    all: [...handlers, ...called.values()],
    findCalled: (wanted) => called.get(identifyDeclaration(wanted)),
  };
}
