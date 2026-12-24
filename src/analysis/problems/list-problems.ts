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
    "The list is empty at the start, so nobody can tell what its items look like.",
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
