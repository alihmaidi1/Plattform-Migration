import {
  findFunctions,
  findParameterNames,
  type GeneratedFile,
  type RequestBody,
  type RouteModel,
  type Step,
} from "../../models/index.js";
import { usesOptionalValues, usesQuery } from "../behavior/index.js";
import { fillTemplate, readTemplate } from "../templates/index.js";

type SupportFile =
  | "JsonNumbers.cs"
  | "JsonValues.cs"
  | "KeepBlankText.cs"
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
  const names: SupportFile[] = [
    ...(hasPathValues ? ["KeepBlankText.cs" as const] : []),
    ...(needs(usesQuery) ? ["QueryValues.cs" as const] : []),
    // JsonValues.cs calls the methods of OptionalValues.cs.
    ...(requestBody || needs(usesOptionalValues) ? ["OptionalValues.cs" as const] : []),
    ...(requestBody ? (["JsonNumbers.cs", "JsonValues.cs", "RequestBody.cs"] as const) : []),
  ];
  return [
    writeProgram(project, { hasPathValues, hasBody: requestBody !== undefined }),
    ...names.map((name) => writeSupport(project, name, requestBody)),
  ];
}

function writeProgram(
  project: string,
  { hasPathValues, hasBody }: { hasPathValues: boolean; hasBody: boolean },
): GeneratedFile {
  const content = fillTemplate(readTemplate("Program.cs"), {
    usings: hasPathValues || hasBody ? `using ${project}.Support;\n` : "",
    options: hasPathValues
      ? "        options.ModelMetadataDetailsProviders.Add(new KeepBlankText());\n"
      : "",
    jsonOptions: hasBody ? BODY_OPTIONS : "",
    middleware: hasBody ? BODY_MIDDLEWARE : "",
  });
  return { path: "Program.cs", content };
}

const BODY_OPTIONS = `        options.JsonSerializerOptions.Converters.Add(new JsonNumbers());
        // A response can hold a whole body inside its own lists and objects.
        options.JsonSerializerOptions.MaxDepth = 2 * RequestBody.MaxDepth;
`;

const BODY_MIDDLEWARE = `// Read JSON bodies, and answer 400 when the JSON is broken, before any route does.
app.UseJsonBody();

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
