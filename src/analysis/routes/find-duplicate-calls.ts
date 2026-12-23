import type { AppCall } from "../express/index.js";
import { readPath } from "./read-path.js";

/** The GET calls whose path an earlier GET call already has, even one that is not supported. */
export function findDuplicateCalls(appCalls: readonly AppCall[]): ReadonlySet<AppCall> {
  const seenPaths = new Set<string>();
  const duplicates = new Set<AppCall>();
  for (const appCall of appCalls) {
    const key = findPathKey(appCall);
    if (key === undefined) continue;
    if (seenPaths.has(key)) duplicates.add(appCall);
    seenPaths.add(key);
  }
  return duplicates;
}

/** Express ignores case and a trailing slash, so paths with the same key match the same requests. */
function findPathKey({ method, call }: AppCall): string | undefined {
  const [pathNode] = call.arguments;
  if (method !== "get" || !pathNode) return;
  const path = readPath(pathNode);
  return path.ok ? path.value.toLowerCase().replace(/\/$/, "") : undefined;
}
