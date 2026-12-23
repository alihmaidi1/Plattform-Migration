import type ts from "typescript";
import { type Problem, problemAt } from "./problem.js";

export function reportExpressUsage(node: ts.Node): Problem {
  return problemAt(
    node,
    "unsupported-express-usage",
    'Express is used in an unsupported way. Only `import express from "express"` with `const app = express()` is read.',
  );
}

export function reportUnsupportedVersion(version: ts.Node, supported: readonly number[]): Problem {
  return problemAt(
    version,
    "unsupported-express-version",
    `Only Express ${supported.join(" and ")} are supported, so no route of the project is converted.`,
  );
}

export function reportAppUsage(node: ts.Node): Problem {
  return problemAt(
    node,
    "unsupported-app-usage",
    "The app is used in a way that may add routes or change responses.",
  );
}

export function reportAppLoad(node: ts.Node): Problem {
  return problemAt(
    node,
    "unsupported-app-usage",
    "This loads the file of the app as a whole, so routes that are added to the app through it are not read. Import the app by its name instead.",
  );
}

export function reportChainedCall(node: ts.Node): Problem {
  return problemAt(
    node,
    "unsupported-route-registration",
    "Calls chained on the app are not supported. Call the app in a new statement.",
  );
}
