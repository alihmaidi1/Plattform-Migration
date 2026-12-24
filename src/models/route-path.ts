/** Paths with the same result match the same requests: case, a last slash and names do not count. */
export function normalizePath(path: string): string {
  return path
    .toLowerCase()
    .replace(/\/$/, "")
    .replace(/\{\w+\}/g, "{}");
}

export function isParameter(segment: string): boolean {
  return segment.startsWith("{");
}

/** The names in the braces, such as `id` for `/students/{id}`. */
export function findParameterNames(path: string): string[] {
  return path
    .split("/")
    .filter(isParameter)
    .map((segment) => segment.slice(1, -1));
}

/** The normalized parts between the slashes. None for `/`. */
export function splitPath(path: string): string[] {
  return normalizePath(path).split("/").slice(1);
}

/** True when some request matches both, such as `/a/top` for `/a/{id}` and `/{name}/top`. */
export function sharesRequests(path: string, other: string): boolean {
  return splitPath(path).length === splitPath(other).length && mayBeInFolder(path, other);
}

/** True when some request matches the path and is at or below the folder. */
export function mayBeInFolder(path: string, folder: string): boolean {
  const segments = splitPath(path);
  return splitPath(folder).every((expected, index) => {
    const segment = segments[index];
    if (segment === undefined) return false;
    return segment === expected || isParameter(segment) || isParameter(expected);
  });
}

/** True when every request for the path is at or below the folder, which has no parameters. */
export function isInFolder(path: string, folder: string): boolean {
  const segments = splitPath(path);
  return splitPath(folder).every((expected, index) => segments[index] === expected);
}

/** True when every request for `path` also matches `wider`, such as `/a/top` and `/a/{id}`. */
export function isCoveredBy(path: string, wider: string): boolean {
  const widerSegments = splitPath(wider);
  const segments = splitPath(path);
  return (
    segments.length === widerSegments.length &&
    widerSegments.every((expected, index) => isParameter(expected) || expected === segments[index])
  );
}
