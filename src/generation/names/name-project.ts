import { startWithLetter, toName } from "./to-name.js";

/**
 * Names that the templates use, which a namespace of the same name would hide, and `System`,
 * whose library .NET would look for in the project's own file. In lower case.
 */
const TAKEN = [
  "argumentexception",
  "badhttprequestexception",
  "brotlistream",
  "compressionmode",
  "controllerbase",
  "cultureinfo",
  "displaymetadataprovidercontext",
  "encoding",
  "exception",
  "gzipstream",
  "headerutilities",
  "httpnocontentoutputformatter",
  "httprequest",
  "iactionresult",
  "idisplaymetadataprovider",
  "invaliddataexception",
  "invalidoperationexception",
  "jsondocument",
  "jsondocumentoptions",
  "jsonelement",
  "jsonexception",
  "jsonnumbers",
  "jsonserializer",
  "jsonserializeroptions",
  "jsonvaluekind",
  "jsonvalues",
  "keepblanktext",
  "math",
  "mediatypeheadervalue",
  "memorystream",
  "notsupportedexception",
  "numberstyles",
  "optionalvalues",
  "program",
  "querystringenumerable",
  "queryvalues",
  "regex",
  "requestbody",
  "results",
  "statuscodes",
  "stream",
  "streamreader",
  "stringcomparison",
  "stringoutputformatter",
  "system",
  "type",
  "utf8jsonreader",
  "utf8jsonwriter",
  "webapplication",
  "zlibstream",
];

/** The project and namespace name, such as `HelloApi` for the folder `hello-api`. */
export function nameProject(sourceName: string): string {
  const name = toName(sourceName);
  return TAKEN.includes(name.toLowerCase()) ? `App${name}` : startWithLetter(name, "App");
}
