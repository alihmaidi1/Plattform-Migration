import type { GeneratedFile, RecordField, ListModel } from "../../models/index.js";
import {
  type ListNames,
  writeComment,
  writePropertyName,
  writeString,
  writeType,
} from "../csharp/index.js";
import { fillTemplate, readTemplate } from "../templates/index.js";
import type { DataClass } from "./collect-data-classes.js";

/** Writes a class for the items of each list. */
export function writeModels(project: string, classes: readonly DataClass[]): GeneratedFile[] {
  return classes.flatMap(({ lists }) =>
    lists.map(({ list, names }) => writeModel(project, list, names)),
  );
}

function writeModel(
  project: string,
  { fields, source }: ListModel,
  { model, properties }: ListNames,
): GeneratedFile {
  const content = fillTemplate(readTemplate("Model.cs"), {
    project,
    source: writeComment(`${source.file}:${String(source.line)}`),
    name: model,
    properties: fields
      .map((field) => writeProperty(field, properties.get(field.name) ?? ""))
      .join("\n"),
  });
  return { path: `Models/${model}.cs`, content };
}

/** The name in the JSON stays that of the source. */
function writeProperty({ name, can }: RecordField, property: string): string {
  const type = writeType(can);
  const lines = [
    `[JsonPropertyName(${writeString(name)})]`,
    // JavaScript leaves a field without a value out of the JSON.
    ...(can.includes("missing") || can.includes("json")
      ? ["[JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]"]
      : []),
    `public ${type.endsWith("?") ? "" : "required "}${type} ${writePropertyName(property)} { get; set; }`,
  ];
  return lines.map((line) => `    ${line}\n`).join("");
}
