import {
  type CounterModel,
  findCounters,
  findFunctions,
  findLists,
  identifyDeclaration,
  type ListModel,
  type RouteModel,
  sortBySource,
  type Step,
} from "../../models/index.js";
import { findAllSteps } from "../behavior/index.js";
import type { ListNames } from "../csharp/index.js";
import { findFreeName, nameDataClass, nameMembers, nameModel } from "../names/index.js";

/** The lists and counters of one source file, which become one C# class. */
export interface DataClass {
  name: string;
  lists: DataList[];
  counters: { counter: CounterModel; member: string }[];
}

interface DataList {
  list: ListModel;
  member: string;
  names: ListNames;
  /** Whether a route gives the name another list. */
  isReplaced: boolean;
}

/** Every controller has a property with this name, and .NET a class. In lower case. */
const TAKEN = ["routedata"];

/** Puts the lists and counters that the routes use into a class for each source file. */
export function collectDataClasses(project: string, routes: readonly RouteModel[]): DataClass[] {
  const steps = routes.flatMap((route) => route.steps);
  const lists = findLists(steps);
  const counters = findCounters(steps);
  const replaced = findReplacedLists(steps);
  // Windows cannot hold two files whose names differ only in case, and C# would take a class with
  // the name of the project for the namespace.
  const taken = new Set([project.toLowerCase(), ...TAKEN]);
  const takeName = (name: string): string => {
    const free = findFreeName(name, (next) => taken.has(next.toLowerCase()));
    taken.add(free.toLowerCase());
    return free;
  };
  const files = [
    ...Map.groupBy(sortBySource([...lists, ...counters]), ({ source }) => source.file),
  ];
  const classes = files.map(([file, group]) => ({
    file,
    group,
    name: takeName(nameDataClass(file)),
  }));
  return classes.map(({ file, group, name }) => {
    const members = nameMembers(
      name,
      group.map((declared) => declared.name),
    );
    const findMember = (declared: { name: string }) => members.get(declared.name) ?? "";
    const isHere = ({ source }: ListModel | CounterModel) => source.file === file;
    return {
      name,
      lists: sortBySource(lists.filter(isHere)).map((list) => {
        const model = takeName(nameModel(list, taken));
        const names = nameList(list, `${name}.${findMember(list)}`, model);
        const isReplaced = replaced.has(identifyDeclaration(list));
        return { list, member: findMember(list), names, isReplaced };
      }),
      counters: sortBySource(counters.filter(isHere)).map((counter) => ({
        counter,
        member: findMember(counter),
      })),
    };
  });
}

function nameList({ fields }: ListModel, place: string, model: string): ListNames {
  const properties = nameMembers(
    model,
    fields.map((field) => field.name),
  );
  return { model, place, properties };
}

/** The lists whose name gets another list, also in a called function. */
function findReplacedLists(steps: readonly Step[]): Set<string> {
  const allSteps = [...steps, ...findFunctions(steps).flatMap((called) => called.steps)];
  return new Set(
    findAllSteps(allSteps).flatMap((step) =>
      step.kind === "replace" ? [identifyDeclaration(step.list)] : [],
    ),
  );
}
