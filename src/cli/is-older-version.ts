/** Compares two versions such as "22.9.0" and "22.13.0" number by number, so 9 is less than 13. */
export function isOlderVersion(version: string, minimum: string): boolean {
  return version.localeCompare(minimum, "en", { numeric: true }) < 0;
}
