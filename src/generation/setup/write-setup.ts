import {
  changesData,
  findFunctions,
  findLists,
  findParameterNames,
  type GeneratedFile,
  type RecordModel,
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
  /** How the project itself reads bodies. Missing when ASP.NET Core reads them all. */
  requestBody: RequestBody | undefined;
  /** The bodies that become a parameter. */
  bodies: readonly RecordModel[];
}

/** Writes `Program.cs`, and the files of `Support/` that the project needs. */
export function writeSetup(
  project: string,
  { routes, steps, middleware, requestBody, bodies: records, methods }: SetupNeeds,
): GeneratedFile[] {
  const hasPathValues = routes.some(({ path }) => findParameterNames(path).length > 0);
  const functions = findFunctions(steps);
  const bodies = [steps, ...functions.map((called) => called.steps)];
  const needs = (uses: (steps: readonly Step[]) => boolean) => bodies.some(uses);
  const hasNumbers =
    requestBody !== undefined ||
    records.some(hasNumberField) ||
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
      hasTwinFields: [...findLists(steps), ...records].some(hasTwins),
      hasRecords: records.length > 0,
      hasBody: requestBody !== undefined,
      hasChanges,
      middleware,
      methods,
    }),
    ...names.map((name) =>
      writeSupport(project, name, { requestBody, hasRecords: records.length > 0 }),
    ),
  ];
}

/** What decides the text of `Program.cs`. */
interface ProgramNeeds extends PipelineNeeds {
  hasPathValues: boolean;
  hasNumbers: boolean;
  /** Whether a record has fields such as `name` and `Name`. */
  hasTwinFields: boolean;
}

function hasNumberField({ fields }: RecordModel): boolean {
  return fields.some(({ can }) => can.includes("number"));
}

function hasTwins({ fields }: RecordModel): boolean {
  return new Set(fields.map(({ name }) => name.toLowerCase())).size < fields.length;
}

function writeProgram(
  project: string,
  { hasPathValues, hasNumbers, hasTwinFields, ...pipeline }: ProgramNeeds,
): GeneratedFile {
  const { hasRecords, hasBody } = pipeline;
  const folders = [
    ...(pipeline.middleware.length > 0 ? ["Functions"] : []),
    ...(hasPathValues || hasNumbers || pipeline.middleware.length > 0 ? ["Support"] : []),
  ];
  const content = fillTemplate(readTemplate("Program.cs"), {
    usings: [
      ...(hasRecords ? ["System.Text.Json.Serialization"] : []),
      "Microsoft.AspNetCore.Mvc.Formatters",
      ...folders.map((folder) => `${project}.${folder}`),
    ]
      .map((name) => `using ${name};\n`)
      .join(""),
    services: hasRecords && !hasBody ? UNPACK_SERVICE : "",
    options: hasPathValues
      ? "        options.ModelMetadataDetailsProviders.Add(new KeepBlankText());\n"
      : "",
    jsonOptions: `${hasNumbers ? NUMBER_OPTIONS : ""}${hasRecords ? STRICT_OPTIONS : ""}${hasTwinFields ? TWIN_OPTIONS : ""}${hasBody ? BODY_OPTIONS : ""}`,
    ...writePipeline(pipeline),
  });
  return { path: "Program.cs", content };
}

const UNPACK_SERVICE = `// Accept bodies that are packed, such as with gzip.
builder.Services.AddRequestDecompression();
`;

const NUMBER_OPTIONS = `        options.JsonSerializerOptions.Converters.Add(new JsonNumbers());
`;

const STRICT_OPTIONS = `        // "22" is a text and not a number.
        options.JsonSerializerOptions.NumberHandling = JsonNumberHandling.Strict;
`;

const TWIN_OPTIONS = `        // Some fields differ only in case.
        options.JsonSerializerOptions.PropertyNameCaseInsensitive = false;
`;

const BODY_OPTIONS = `        // A response can hold a whole body inside its own lists and objects.
        options.JsonSerializerOptions.MaxDepth = 2 * RequestBody.MaxDepth;
`;

const WAITED_BODY = `            // A slow sender does not hold up the others.
            context.Request.EnableBuffering();
            await context.Request.Body.CopyToAsync(Stream.Null, context.RequestAborted);
            context.Request.Body.Position = 0;

`;

const KEPT_BODY = `
        // ASP.NET Core reads the body again for the actions with a DTO.
        request.Body = new MemoryStream(bytes);
        request.Headers.Remove(HeaderNames.ContentEncoding);
`;

function writeSupport(
  project: string,
  name: SupportFile,
  { requestBody, hasRecords }: { requestBody: RequestBody | undefined; hasRecords: boolean },
): GeneratedFile {
  const isEmpty = requestBody?.withoutJson === "empty-object";
  const withoutJson = isEmpty ? "new Dictionary<string, object?>()" : "null";
  return {
    path: `Support/${name}`,
    content: fillTemplate(readTemplate(name), {
      project,
      withoutJson,
      waitedBody: hasRecords && !requestBody ? WAITED_BODY : "",
      keptBody: hasRecords ? KEPT_BODY : "",
    }),
  };
}
