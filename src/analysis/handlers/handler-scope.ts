import type ts from "typescript";

/** What the names inside one handler stand for. */
export interface HandlerScope {
  handler: ts.ArrowFunction | ts.FunctionExpression;
  request: ts.Symbol;
  response: ts.Symbol;
  /** The names of the parameters in the path of the route. */
  pathParameters: readonly string[];
  checker: ts.TypeChecker;
}
