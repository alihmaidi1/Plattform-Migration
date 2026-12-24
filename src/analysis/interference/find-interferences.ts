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

export function findInterferences(
  usages: readonly ExpressUsage[],
  unreadCode: readonly Problem[],
): Interference[] {
  return [
    ...usages.flatMap(findInUsage),
    ...unreadCode.map(({ file, position }) => ({
      file,
      position,
      timing: "in-place" as const,
      mayAffect: () => true,
    })),
  ];
}

function findInUsage(usage: ExpressUsage): Interference[] {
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
      const mayAffect = findRouteTest(usage.appCall);
      const chained = usage.chainedNames.map((name) => interferenceAt(name, () => true));
      return mayAffect ? [interferenceAt(usage.appCall.call, mayAffect), ...chained] : chained;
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
