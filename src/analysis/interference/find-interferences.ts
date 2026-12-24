import ts from "typescript";
import type { ExpressUsage } from "../express/index.js";
import type { Problem } from "../problems/index.js";
import { findRouteTest, type RouteTest } from "./find-route-test.js";
import { usesOnlyLocals } from "./uses-only-locals.js";
import { wrapsApp } from "./wraps-app.js";

/**
 * `in-place` code runs where it stands. A function runs `any-time` after its file is loaded.
 * Code `around-app` runs for every request, even when it is added after the routes.
 */
export type Timing = "in-place" | "any-time" | "around-app";

/** Unsupported code that may answer a request, or change the response, before a route does. */
export interface Interference {
  file: ts.SourceFile;
  position: number;
  timing: Timing;
  mayAffect: RouteTest;
}

/** Routes that were read do not count here: they answer in the new project as well. */
export function findInterferences(
  usages: readonly ExpressUsage[],
  readCalls: ReadonlySet<ts.CallExpression>,
  unreadCode: readonly Problem[],
): Interference[] {
  return [
    ...usages.flatMap((usage) => findInUsage(usage, readCalls)),
    ...unreadCode.map(({ file, position }) => ({
      file,
      position,
      timing: "in-place" as const,
      mayAffect: () => true,
    })),
  ];
}

function findInUsage(
  usage: ExpressUsage,
  readCalls: ReadonlySet<ts.CallExpression>,
): Interference[] {
  switch (usage.kind) {
    case "app-created":
    case "harmless-call":
      return [];
    case "unsupported-express-usage":
      return usage.reachesEveryApp ? [interferenceAround(usage.node)] : [];
    case "unsupported-app-usage":
      if (usesOnlyLocals(usage.node)) return [];
      return [
        wrapsApp(usage.node)
          ? interferenceAround(usage.node)
          : interferenceAt(usage.node, () => true),
      ];
    case "app-call": {
      const { call } = usage.appCall;
      const mayAffect = readCalls.has(call) ? undefined : findRouteTest(usage.appCall);
      const chained = usage.chainedNames.map((name) => interferenceAt(name, () => true));
      if (!mayAffect) return chained;
      const interference = interferenceAt(call, mayAffect);
      // Express looks for app.param() at each request, also when it stands below the routes.
      const timing = usage.appCall.method === "param" ? "around-app" : interference.timing;
      return [{ ...interference, timing }, ...chained];
    }
  }
}

function interferenceAt(node: ts.Node, mayAffect: RouteTest): Interference {
  return {
    file: node.getSourceFile(),
    position: node.getStart(),
    timing: ts.findAncestor(node, ts.isFunctionLike) ? "any-time" : "in-place",
    mayAffect,
  };
}

function interferenceAround(node: ts.Node): Interference {
  return { ...interferenceAt(node, () => true), timing: "around-app" };
}
