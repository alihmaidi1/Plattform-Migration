import { normalizePath } from "../../models/index.js";
import type { AppCall } from "../express/index.js";
import { findHttpMethod } from "./find-http-method.js";
import { readPath } from "./read-path.js";

/** The routes whose method and path an earlier route already has, even one that is not supported. */
export function findDuplicateCalls(appCalls: readonly AppCall[]): ReadonlySet<AppCall> {
  const seenKeys = new Set<string>();
  const duplicates = new Set<AppCall>();
  for (const appCall of appCalls) {
    const key = findRouteKey(appCall);
    if (key === undefined) continue;
    if (seenKeys.has(key)) duplicates.add(appCall);
    seenKeys.add(key);
  }
  return duplicates;
}

function findRouteKey({ method: callName, call }: AppCall): string | undefined {
  const method = findHttpMethod(callName);
  const [pathNode] = call.arguments;
  if (!method || !pathNode) return;
  const path = readPath(pathNode);
  return path.ok ? `${method} ${normalizePath(path.value)}` : undefined;
}
