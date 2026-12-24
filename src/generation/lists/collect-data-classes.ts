import { findLists, type ListModel, type RouteModel, sortBySource } from "../../models/index.js";
import type { ListNames } from "../csharp/index.js";
import { findFreeName, nameDataClass, nameMembers, nameModel } from "../names/index.js";

/** The lists of one source file, which become one C# class. */
export interface DataClass {
  name: string;
  lists: { list: ListModel; member: string; names: ListNames }[];
}

/** Every controller has a property with this name, and .NET a class. In lower case. */
const TAKEN = ["routedata"];

/** Puts the lists that the routes use into a class for each source file. */
export function collectDataClasses(project: string, routes: readonly RouteModel[]): DataClass[] {
  const lists = sortBySource(findLists(routes.flatMap(({ steps }) => steps)));
  // Windows cannot hold two files whose names differ only in case, and C# would take a class with
  // the name of the project for the namespace.
  const taken = new Set([project.toLowerCase(), ...TAKEN]);
  const takeName = (name: string): string => {
    const free = findFreeName(name, (next) => taken.has(next.toLowerCase()));
    taken.add(free.toLowerCase());
    return free;
  };
  const files = [...Map.groupBy(lists, ({ source }) => source.file)];
  const classes = files.map(([file, group]) => ({ name: takeName(nameDataClass(file)), group }));
  return classes.map(({ name, group }) => {
    const members = nameMembers(
      name,
      group.map((list) => list.name),
    );
    return {
      name,
      lists: group.map((list) => {
        const model = takeName(nameModel(list, taken));
        return nameList(list, { name, member: members.get(list.name) ?? "", model });
      }),
    };
  });
}

function nameList(
  list: ListModel,
  { name, member, model }: { name: string; member: string; model: string },
): DataClass["lists"][number] {
  const properties = nameMembers(
    model,
    list.fields.map((field) => field.name),
  );
  return { list, member, names: { model, place: `${name}.${member}`, properties } };
}
