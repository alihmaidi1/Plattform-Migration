/** Express ignores case and a trailing slash, so equal results match the same requests. */
export function normalizePath(path: string): string {
  return path.toLowerCase().replace(/\/$/, "");
}
