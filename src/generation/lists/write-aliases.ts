/**
 * Names the classes of `Models/` one by one. With `using Shop.Models;`, a class such as `Task` would
 * be ambiguous, because .NET has one as well.
 */
export function writeAliases(project: string, models: Iterable<string>): string {
  return [...new Set(models)]
    .sort()
    .map(
      (model) => `using ${model} = ${project}.Models.${model};
`,
    )
    .join("");
}
