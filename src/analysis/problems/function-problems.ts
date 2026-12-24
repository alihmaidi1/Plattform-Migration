import type ts from "typescript";
import { type Problem, problemAt } from "./problem.js";

export function reportFunctionForm(node: ts.Node): Problem {
  return problemAt(
    node,
    "unsupported-function",
    "The function is async, a generator, or has a parameter with a default, a pattern or a rest.",
  );
}

export function reportRecursion(node: ts.Node): Problem {
  return problemAt(node, "unsupported-function", "The function calls itself.");
}

export function reportUnreadFunction(node: ts.Node): Problem {
  return problemAt(
    node,
    "unsupported-function",
    "The function is in a JavaScript file or in a file with a syntax error, which is not read.",
  );
}

export function reportArgumentCount(call: ts.Node): Problem {
  return problemAt(
    call,
    "unsupported-function",
    "The call does not give exactly one value for each parameter of the function.",
  );
}

export function reportArgument(argument: ts.Node): Problem {
  return problemAt(
    argument,
    "unsupported-function",
    "This value cannot be given to a function yet. It can be req, res, a text, a number, a value of req.params, req.query or req.body, or a list and its items. A function that gets res also takes an object.",
  );
}

export function reportAnswerUse(call: ts.Node): Problem {
  return problemAt(
    call,
    "unsupported-function",
    "A function that gets res has to send the response in every case. Its call can only stand alone or behind return.",
  );
}

export function reportOtherRoles(node: ts.Node): Problem {
  return problemAt(
    node,
    "unsupported-function",
    "One call gives req or res to a parameter of the function, and another call gives it something else.",
  );
}

export function reportFunctionStatement(statement: ts.Node): Problem {
  return problemAt(
    statement,
    "unsupported-function",
    "The function does something that is not supported. It can use const and if, and return a value.",
  );
}

/** The value inside a result that is not supported. */
export function reportResult({ file, position }: Problem): Problem {
  return {
    code: "unsupported-function",
    message:
      "The function gives back something that is not supported. It can be a JSON value of literals, parameters and results of other functions, or a condition with === and !==.",
    file,
    position,
  };
}

export function reportMixedResult(node: ts.Node): Problem {
  return problemAt(
    node,
    "unsupported-function",
    "The function gives back an item of a list in one case and something else in another.",
  );
}
