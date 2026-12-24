import {
  changesData,
  findFunctions,
  findLists,
  findParameterNames,
  type GeneratedFile,
  type ListModel,
  type RequestBody,
  type RouteModel,
  type Step,
} from "../../models/index.js";
import {
  usesConversions,
  usesOptionalValues,
  usesPlaces,
  usesQuery,
  usesStoredData,
  writesNumbers,
} from "../behavior/index.js";
import { fillTemplate, readTemplate } from "../templates/index.js";

type SupportFile =
  | "JsonNumbers.cs"
  | "JsonValues.cs"
  | "KeepBlankText.cs"
  | "ListValues.cs"
  | "NumberValues.cs"
  | "OneAtATime.cs"
  | "OptionalValues.cs"
  | "QueryValues.cs"
  | "RequestBody.cs";

/** Writes `Program.cs`, and the files of `Support/` that the project needs. */
export function writeSetup(
  project: string,
  routes: readonly RouteModel[],
  requestBody: RequestBody | undefined,
): GeneratedFile[] {
  const hasPathValues = routes.some(({ path }) => findParameterNames(path).length > 0);
  const steps = routes.flatMap((route) => route.steps);
  const bodies = [steps, ...findFunctions(steps).map((called) => called.steps)];
  const needs = (uses: (steps: readonly Step[]) => boolean) => bodies.some(uses);
  const hasNumbers =
    requestBody !== undefined ||
    [usesConversions, usesStoredData, writesNumbers].some((uses) => needs(uses));
  const hasChanges = changesData(steps);
  const names: SupportFile[] = [
    ...(needs(usesPlaces) ? ["ListValues.cs" as const] : []),
    ...(hasChanges ? ["OneAtATime.cs" as const] : []),
    ...(hasPathValues ? ["KeepBlankText.cs" as const] : []),
    ...(needs(usesQuery) ? ["QueryValues.cs" as const] : []),
    // JsonValues.cs calls the methods of OptionalValues.cs.
    ...(requestBody || needs(usesOptionalValues) ? ["OptionalValues.cs" as const] : []),
    ...(needs(usesConversions) ? ["NumberValues.cs" as const] : []),
    ...(hasNumbers ? ["JsonNumbers.cs" as const] : []),
    ...(requestBody ? (["JsonValues.cs", "RequestBody.cs"] as const) : []),
  ];
  return [
    writeProgram(project, {
      hasPathValues,
      hasNumbers,
      hasTwinFields: findLists(steps).some(hasTwins),
      hasBody: requestBody !== undefined,
      hasChanges,
    }),
    ...names.map((name) => writeSupport(project, name, requestBody)),
  ];
}

/** What decides the text of `Program.cs`. */
interface ProgramNeeds {
  hasPathValues: boolean;
  hasNumbers: boolean;
  /** Whether the items of a list have fields such as `name` and `Name`. */
  hasTwinFields: boolean;
  hasBody: boolean;
  /** Whether a route changes a list. */
  hasChanges: boolean;
}

function hasTwins({ fields }: ListModel): boolean {
  return new Set(fields.map(({ name }) => name.toLowerCase())).size < fields.length;
}

function writeProgram(
  project: string,
  { hasPathValues, hasNumbers, hasTwinFields, hasBody, hasChanges }: ProgramNeeds,
): GeneratedFile {
  const content = fillTemplate(readTemplate("Program.cs"), {
    usings: hasPathValues || hasNumbers ? `using ${project}.Support;\n` : "",
    options: hasPathValues
      ? "        options.ModelMetadataDetailsProviders.Add(new KeepBlankText());\n"
      : "",
    jsonOptions: `${hasNumbers ? NUMBER_OPTIONS : ""}${hasTwinFields ? TWIN_OPTIONS : ""}${hasBody ? BODY_OPTIONS : ""}`,
    middleware: `${hasBody ? BODY_MIDDLEWARE : ""}${hasChanges ? CHANGE_MIDDLEWARE : ""}`,
  });
  return { path: "Program.cs", content };
}

const NUMBER_OPTIONS = `        options.JsonSerializerOptions.Converters.Add(new JsonNumbers());
`;

const TWIN_OPTIONS = `        // Some fields differ only in case.
        options.JsonSerializerOptions.PropertyNameCaseInsensitive = false;
`;

const BODY_OPTIONS = `        // A response can hold a whole body inside its own lists and objects.
        options.JsonSerializerOptions.MaxDepth = 2 * RequestBody.MaxDepth;
`;

const BODY_MIDDLEWARE = `// Read JSON bodies, and answer 400 when the JSON is broken, before any route does.
app.UseJsonBody();

`;

const CHANGE_MIDDLEWARE = `// Answer one request at a time, as Node.js does, because requests change the data.
app.UseOneAtATime();

`;

function writeSupport(
  project: string,
  name: SupportFile,
  requestBody: RequestBody | undefined,
): GeneratedFile {
  const isEmpty = requestBody?.withoutJson === "empty-object";
  const withoutJson = isEmpty ? "new Dictionary<string, object?>()" : "null";
  return {
    path: `Support/${name}`,
    content: fillTemplate(readTemplate(name), { project, withoutJson }),
  };
}
