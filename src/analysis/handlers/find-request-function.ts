import ts from "typescript";
import {
  failure,
  reportHandlerNotFound,
  reportUnreadFunction,
  requiredBy,
  type Result,
  success,
} from "../problems/index.js";
import { canReadFile, type SourceProject } from "../project/index.js";
import { findFunction, type FoundFunction, type FunctionNode } from "./find-function.js";

export interface RequestFunction {
  node: FunctionNode;
  /** Missing when the function is written in the call on the app itself. */
  found: FoundFunction | undefined;
}

/** Finds the function that a call on the app gives to Express, inline or by its name. */
export function findRequestFunction(
  argument: ts.Expression,
  project: SourceProject,
): Result<RequestFunction> {
  if (ts.isArrowFunction(argument) || ts.isFunctionExpression(argument)) {
    return success({ node: argument, found: undefined });
  }
  const found = findFunction(argument, project);
  if (!found || isCreatedLater(found, argument)) return failure(reportHandlerNotFound(argument));
  return canReadFile(found.node.getSourceFile(), project)
    ? success({ node: found.node, found })
    : failure(requiredBy(reportUnreadFunction(found.node), argument));
}

/** `app.get("/a", get); const get = ...` stops the project at its start. */
function isCreatedLater({ statements }: FoundFunction, argument: ts.Expression): boolean {
  return statements.some(
    (statement) =>
      ts.isVariableStatement(statement) &&
      statement.getSourceFile() === argument.getSourceFile() &&
      statement.pos > argument.pos,
  );
}
