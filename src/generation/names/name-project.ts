import { startWithLetter, toName } from "./to-name.js";

/**
 * Names that the templates use, which a namespace of the same name would hide, and `System`,
 * whose library .NET would look for in the project's own file. In lower case.
 */
const TAKEN = [
  "controllerbase",
  "displaymetadataprovidercontext",
  "httpnocontentoutputformatter",
  "httprequest",
  "iactionresult",
  "idisplaymetadataprovider",
  "keepblanktext",
  "program",
  "querystringenumerable",
  "queryvalues",
  "results",
  "stringoutputformatter",
  "system",
  "webapplication",
];

/** The project and namespace name, such as `HelloApi` for the folder `hello-api`. */
export function nameProject(sourceName: string): string {
  const name = toName(sourceName);
  return TAKEN.includes(name.toLowerCase()) ? `App${name}` : startWithLetter(name, "App");
}
