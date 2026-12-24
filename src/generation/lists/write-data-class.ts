import type {
  CounterModel,
  GeneratedFile,
  JsonValue,
  ListModel,
  ValueKind,
} from "../../models/index.js";
import {
  createNames,
  type ListNames,
  writeComment,
  writeCommentLine,
  writeDouble,
  writeFieldValue,
} from "../csharp/index.js";
import { fillTemplate, findIndent, readTemplate } from "../templates/index.js";
import type { DataClass } from "./collect-data-classes.js";
import { writeAliases } from "./write-aliases.js";

/** Writes the class for the lists and counters of one source file. */
export function writeDataClass(
  project: string,
  { name, lists, counters }: DataClass,
): GeneratedFile {
  const members = [
    ...counters.map(({ counter, member }) => writeCounter(counter, member)),
    ...lists.map(writeList),
  ];
  const aliases = writeAliases(
    project,
    lists.map(({ names }) => names.model),
  );
  const support = lists.some(({ list }) => hasJsonNull(list)) ? `using ${project}.Support;\n` : "";
  const content = fillTemplate(readTemplate("Data.cs"), {
    usings: aliases || support ? `${support}${aliases}\n` : "",
    project,
    name,
    members: members.join("\n"),
  });
  return { path: `Data/${name}.cs`, content };
}

function hasJsonNull({ fields, items }: ListModel): boolean {
  const names = fields.filter(({ can }) => can.includes("json")).map((field) => field.name);
  return items.some((item) => names.some((name) => item[name] === null));
}

function writeCounter({ source, comments, start }: CounterModel, name: string): string {
  const template = readTemplate("Counter.cs");
  return fillTemplate(template, {
    source: writeComment(`${source.file}:${String(source.line)}`),
    comments: writeComments(comments, findIndent(template, "source")),
    name,
    start: writeDouble(start).replace(/d$/, ""),
  });
}

function writeComments(comments: readonly string[], indent: string): string {
  return comments.map((line) => writeCommentLine(line, indent)).join("");
}

function writeList({ list, member, names, isReplaced }: DataClass["lists"][number]): string {
  const template = readTemplate("List.cs");
  const indent = findIndent(template, "source");
  const kinds = new Map(list.fields.map(({ name, can }) => [name, can]));
  return fillTemplate(template, {
    source: writeComment(`${list.source.file}:${String(list.source.line)}`),
    comments: writeComments(list.comments, indent),
    readonly: isReplaced ? "" : "readonly ",
    model: names.model,
    name: member,
    items: writeItems(
      list.items.map((item) => writeItem(item, { names, kinds, indent: `${indent}    ` })),
      indent,
    ),
  });
}

function writeItems(items: readonly string[], indent: string): string {
  return items.length === 0 ? "" : `\n${indent}{\n${items.join("")}${indent}}`;
}

function writeItem(
  item: Readonly<Record<string, JsonValue>>,
  place: { names: ListNames; kinds: ReadonlyMap<string, readonly ValueKind[]>; indent: string },
): string {
  const { names, kinds, indent } = place;
  const inner = `${indent}    `;
  const fields = Object.entries(item).map(([field, value]) => {
    const before = `${names.properties.get(field) ?? ""} = `;
    const literal = { kind: "literal", value } as const;
    const can = kinds.get(field) ?? [];
    return `${inner}${before}${writeFieldValue(literal, can, { indent: inner, before }, NO_NAMES)},\n`;
  });
  return `${indent}new()\n${indent}{\n${fields.join("")}${indent}},\n`;
}

/** A literal has no variables. */
const NO_NAMES = createNames([], {
  methods: new Map(),
  lists: new Map(),
  counters: new Map(),
  bodies: new Map(),
});
