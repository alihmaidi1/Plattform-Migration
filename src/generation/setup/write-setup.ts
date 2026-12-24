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
  buildsAnswers,
  usesConversions,
  usesOptionalValues,
  usesPlaces,
  usesQuery,
  usesStoredData,
  writesNumbers,
} from "../behavior/index.js";
import { fillTemplate, readTemplate } from "../templates/index.js";
import { type PipelineNeeds, writePipeline } from "./write-pipeline.js";

type SupportFile =
  | "Answers.cs"
  | "JsonNumbers.cs"
  | "JsonValues.cs"
  | "KeepBlankText.cs"
  | "ListValues.cs"
  | "Middleware.cs"
  | "NumberValues.cs"
  | "OneAtATime.cs"
  | "OptionalValues.cs"
  | "QueryValues.cs"
  | "RequestBody.cs";

interface SetupNeeds extends Pick<PipelineNeeds, "middleware" | "methods"> {
  routes: readonly RouteModel[];
  /** The steps of the routes, and those that ask the middleware. */
  steps: readonly Step[];
  requestBody: RequestBody | undefined;
}

/** Writes `Program.cs`, and the files of `Support/` that the project needs. */
export function writeSetup(
  project: string,
  { routes, steps, middleware, requestBody, methods }: SetupNeeds,
): GeneratedFile[] {
  const hasPathValues = routes.some(({ path }) => findParameterNames(path).length > 0);
  const functions = findFunctions(steps);
  const bodies = [steps, ...functions.map((called) => called.steps)];
  const needs = (uses: (steps: readonly Step[]) => boolean) => bodies.some(uses);
  const hasNumbers =
    requestBody !== undefined ||
    [usesConversions, usesStoredData, writesNumbers].some((uses) => needs(uses));
  const hasChanges = changesData(steps);
  const names: SupportFile[] = [
    ...(functions.some(buildsAnswers) ? ["Answers.cs" as const] : []),
    ...(needs(usesPlaces) ? ["ListValues.cs" as const] : []),
    ...(middleware.length > 0 ? ["Middleware.cs" as const] : []),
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
      middleware,
      methods,
    }),
    ...names.map((name) => writeSupport(project, name, requestBody)),
  ];
}

/** What decides the text of `Program.cs`. */
interface ProgramNeeds extends PipelineNeeds {
  hasPathValues: boolean;
  hasNumbers: boolean;
  /** Whether the items of a list have fields such as `name` and `Name`. */
  hasTwinFields: boolean;
}

function hasTwins({ fields }: ListModel): boolean {
  return new Set(fields.map(({ name }) => name.toLowerCase())).size < fields.length;
}

function writeProgram(
  project: string,
  { hasPathValues, hasNumbers, hasTwinFields, ...pipeline }: ProgramNeeds,
): GeneratedFile {
  const folders = [
    ...(pipeline.middleware.length > 0 ? ["Functions"] : []),
    ...(hasPathValues || hasNumbers || pipeline.middleware.length > 0 ? ["Support"] : []),
  ];
  const content = fillTemplate(readTemplate("Program.cs"), {
    usings: folders.map((folder) => `using ${project}.${folder};\n`).join(""),
    options: hasPathValues
      ? "        options.ModelMetadataDetailsProviders.Add(new KeepBlankText());\n"
      : "",
    jsonOptions: `${hasNumbers ? NUMBER_OPTIONS : ""}${hasTwinFields ? TWIN_OPTIONS : ""}${pipeline.hasBody ? BODY_OPTIONS : ""}`,
    ...writePipeline(pipeline),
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
