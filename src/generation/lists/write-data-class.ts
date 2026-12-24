import type { GeneratedFile, JsonValue } from "../../models/index.js";
import {
  createNames,
  type ListNames,
  writeComment,
  writeCommentLine,
  writeDouble,
  writeType,
  writeValue,
} from "../csharp/index.js";
import { fillTemplate, findIndent, readTemplate } from "../templates/index.js";
import type { DataClass } from "./collect-data-classes.js";
import { writeAliases } from "./write-aliases.js";

/** Writes the class for the lists of one source file. */
export function writeDataClass(project: string, { name, lists }: DataClass): GeneratedFile {
  const content = fillTemplate(readTemplate("Data.cs"), {
    aliases: writeAliases(
      project,
      lists.map(({ names }) => names.model),
    ),
    project,
    name,
    lists: lists.map(writeList).join("\n"),
  });
  return { path: `Data/${name}.cs`, content };
}

function writeList({ list, member, names }: DataClass["lists"][number]): string {
  const template = readTemplate("List.cs");
  const indent = findIndent(template, "source");
  const objectFields = new Set(
    list.fields.filter(({ can }) => writeType(can).startsWith("object")).map((field) => field.name),
  );
  return fillTemplate(template, {
    source: writeComment(`${list.source.file}:${String(list.source.line)}`),
    comments: list.comments.map((line) => writeCommentLine(line, indent)).join(""),
    model: names.model,
    name: member,
    items: list.items
      .map((item) => writeItem(item, { names, objectFields, indent: `${indent}    ` }))
      .join(""),
  });
}

function writeItem(
  item: Readonly<Record<string, JsonValue>>,
  place: { names: ListNames; objectFields: ReadonlySet<string>; indent: string },
): string {
  const { names, objectFields, indent } = place;
  const inner = `${indent}    `;
  const fields = Object.entries(item).map(([field, value]) => {
    const before = `${names.properties.get(field) ?? ""} = `;
    // An int inside an `object` equals no double, which all numbers of a request are.
    const code =
      typeof value === "number" && objectFields.has(field)
        ? writeDouble(value)
        : writeValue({ kind: "literal", value }, { indent: inner, before }, NO_NAMES);
    return `${inner}${before}${code},\n`;
  });
  return `${indent}new()\n${indent}{\n${fields.join("")}${indent}},\n`;
}

/** A literal has no variables. */
const NO_NAMES = createNames([], { methods: new Map(), lists: new Map() });
