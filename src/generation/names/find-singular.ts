/** `student` for `students`. Nothing for a name that is not a plural. */
export function findSingular(name: string): string | undefined {
  if (/[^aeiou]ies$/i.test(name)) return name.replace(/ies$/i, "y");
  if (/(?:ss|sh|ch|x)es$/i.test(name)) return name.slice(0, -2);
  // `status` and `analysis` are no plurals.
  return /[^sui]s$/i.test(name) ? name.slice(0, -1) : undefined;
}
