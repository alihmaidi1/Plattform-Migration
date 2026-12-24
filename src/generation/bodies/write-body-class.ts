import type { GeneratedFile } from "../../models/index.js";
import { writeComment, writePropertyName, writeString, writeType } from "../csharp/index.js";
import { fillTemplate, readTemplate } from "../templates/index.js";
import type { BodyClass } from "./collect-body-classes.js";

/** Writes the class that ASP.NET Core fills with the body of a request. */
export function writeBodyClass(project: string, { record, names }: BodyClass): GeneratedFile {
  const { fields, source } = record;
  const content = fillTemplate(readTemplate("Dto.cs"), {
    project,
    source: writeComment(`${source.file}:${String(source.line)}`),
    name: names.model,
    properties: fields
      .map(({ name, can }) => {
        const property = writePropertyName(names.properties.get(name) ?? "");
        return `    [JsonPropertyName(${writeString(name)})]\n    public ${writeType(can)} ${property} { get; set; }\n`;
      })
      .join("\n"),
  });
  return { path: `DTOs/${names.model}.cs`, content };
}
