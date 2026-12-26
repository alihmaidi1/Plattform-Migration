// An old Node.js loads this file, so it imports no package.
import type { Problem } from "./outcome.js";

export function reportOldNode(currentNode: string, oldestNode: string): Problem {
  return {
    what: `fmigration needs Node.js ${oldestNode} or later, but this version is older.`,
    values: [currentNode],
    next: "Install a newer version from https://nodejs.org and run the command again.",
  };
}
