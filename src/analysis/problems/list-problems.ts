import type ts from "typescript";
import { type Problem, problemAt } from "./problem.js";

export function reportListItem(item: ts.Node): Problem {
  return problemAt(
    item,
    "unsupported-list",
    "This item is not a plain object of literals, so the list cannot be converted.",
  );
}

export function reportEmptyList(list: ts.Node): Problem {
  return problemAt(
    list,
    "unsupported-list",
    "The list is empty at the start and no route adds items, so nobody can tell what they look like.",
  );
}

export function reportUnclearList(list: ts.Node): Problem {
  return problemAt(
    list,
    "unsupported-list",
    "A field is null in one item and not there in another. Express sends the one and leaves out the other.",
  );
}

export function reportListUse(use: ts.Node): Problem {
  return problemAt(
    use,
    "unsupported-list",
    "This code uses a list, but no route runs it. It may change the list before a route reads it.",
  );
}

export function reportSearch(call: ts.Node): Problem {
  return problemAt(
    call,
    "unsupported-list",
    "This use of a list is not supported. It can call find, filter, findIndex and some with a condition on one item, and read length.",
  );
}

export function reportCounterUse(use: ts.Node): Problem {
  return problemAt(
    use,
    "unsupported-list",
    "This code uses a number that the routes count up, but no route runs it. It may change the number.",
  );
}

export function reportNewItem(item: ts.Node): Problem {
  return problemAt(
    item,
    "unsupported-list",
    "This cannot be put into a list yet. It can be an object whose fields are written one by one, or an item of the same list.",
  );
}

export function reportFieldValue(value: ts.Node): Problem {
  return problemAt(
    value,
    "unsupported-list",
    "This value cannot be stored in an item. It can be a literal, a value of the request, a new ID such as nextId++ or students.length + 1, or a text, number or answer.",
  );
}

export function reportListChange(change: ts.Node): Problem {
  return problemAt(
    change,
    "unsupported-list",
    "This change of a list is not supported. It can be push(item), splice(index, 1), list[index] = item with an index of findIndex, list = list.filter(...), and item.field = value.",
  );
}

export function reportChangeInObject(value: ts.Node): Problem {
  return problemAt(
    value,
    "unsupported-list",
    "This object changes a list while it is built, and a field can be missing. Store the result of the change in a constant first.",
  );
}
