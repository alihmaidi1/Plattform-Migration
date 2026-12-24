const INT_MAX = 2 ** 31 - 1;
const INT_MIN = -(2 ** 31);

/** The shortest C# number type that holds the value: `30`, `2147483648L` or `0.1d`. */
export function writeNumber(value: number): string {
  if (!Number.isSafeInteger(value)) return writeDouble(value);
  return value >= INT_MIN && value <= INT_MAX ? String(value) : `${String(value)}L`;
}

export function writeDouble(value: number): string {
  return `${String(value)}d`;
}
