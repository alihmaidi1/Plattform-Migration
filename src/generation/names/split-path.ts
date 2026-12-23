/** The segments from the resource on, without a leading `api` and version. */
export function splitPath(path: string): string[] {
  const segments = path.split("/").filter((segment) => segment !== "");
  const resource = segments.findIndex((segment) => !/^(?:api|v\d+)$/i.test(segment));
  return resource === -1 ? segments.slice(-1) : segments.slice(resource);
}
