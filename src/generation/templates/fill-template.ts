/** Replaces every `{{name}}` in one pass, so that a `{{name}}` inside a value stays as it is. */
export function fillTemplate(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_placeholder, name: string) => {
    const value = values[name];
    if (value === undefined) throw new Error(`The template needs a value for ${name}`);
    return value;
  });
}
