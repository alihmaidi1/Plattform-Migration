import ts from "typescript";

interface ResponseCall {
  /** Missing when the handler does not set a status. */
  status: ts.Expression | undefined;
  body: ts.Expression;
}

/** Finds `res.json(body)` or `res.status(status).json(body)` when a handler does nothing else. */
export function findResponseCall(
  handler: ts.ArrowFunction | ts.FunctionExpression,
  checker: ts.TypeChecker,
): ResponseCall | undefined {
  const response = findResponseParameter(handler, checker);
  const expression = findOnlyExpression(handler.body);
  const json = expression && findMethodCall(expression, "json");
  if (!response || !json) return;

  const isResponse = (node: ts.Expression) =>
    ts.isIdentifier(node) && checker.getSymbolAtLocation(node) === response;
  if (isResponse(json.target)) return { status: undefined, body: json.argument };
  const status = findMethodCall(json.target, "status");
  return status && isResponse(status.target)
    ? { status: status.argument, body: json.argument }
    : undefined;
}

/** The symbol of the second parameter, when Express calls the function as a plain handler. */
function findResponseParameter(
  { parameters, asteriskToken }: ts.ArrowFunction | ts.FunctionExpression,
  checker: ts.TypeChecker,
): ts.Symbol | undefined {
  // Calling a generator does not run its body, and Express skips a handler with four parameters.
  if (asteriskToken || parameters.length > 3) return;
  const response = parameters[1];
  return response && parameters.every(isPlainParameter)
    ? checker.getSymbolAtLocation(response.name)
    : undefined;
}

function isPlainParameter(parameter: ts.ParameterDeclaration): boolean {
  const { name, initializer, dotDotDotToken } = parameter;
  return ts.isIdentifier(name) && !initializer && !dotDotDotToken;
}

function findOnlyExpression(body: ts.ConciseBody): ts.Expression | undefined {
  if (!ts.isBlock(body)) return body;
  const [statement, second] = body.statements;
  if (!statement || second) return;
  return ts.isExpressionStatement(statement) || ts.isReturnStatement(statement)
    ? statement.expression
    : undefined;
}

/** Splits a call with one argument, such as `res.json(body)`, into its parts. */
function findMethodCall(
  node: ts.Expression,
  method: string,
): { target: ts.Expression; argument: ts.Expression } | undefined {
  if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return;
  const [argument, second] = node.arguments;
  if (node.expression.name.text !== method || !argument || second) return;
  return { target: node.expression.expression, argument };
}
