/** The spaces before the line of `{{name}}`, so that later lines of its value fit the template. */
export function findIndent(template: string, name: string): string {
  const line = template.split("\n").find((text) => text.includes(`{{${name}}}`));
  if (line === undefined) throw new Error(`The template has no place for ${name}`);
  return /^ */.exec(line)?.[0] ?? "";
}
