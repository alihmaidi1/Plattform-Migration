import {
  findFunctions,
  findParameterNames,
  type GeneratedFile,
  type RouteModel,
} from "../../models/index.js";
import { usesQueryValues } from "../behavior/index.js";
import { fillTemplate, readTemplate } from "../templates/index.js";

/** Writes `Program.cs`, and the files of `Support/` that the routes need. */
export function writeSetup(project: string, routes: readonly RouteModel[]): GeneratedFile[] {
  const hasPathValues = routes.some(({ path }) => findParameterNames(path).length > 0);
  const files = [writeProgram(project, hasPathValues)];
  if (hasPathValues) files.push(writeSupport(project, "KeepBlankText.cs"));
  if (needsQueryValues(routes)) files.push(writeSupport(project, "QueryValues.cs"));
  return files;
}

function needsQueryValues(routes: readonly RouteModel[]): boolean {
  const steps = routes.flatMap((route) => route.steps);
  const bodies = [steps, ...findFunctions(steps).map((called) => called.steps)];
  return bodies.some(usesQueryValues);
}

function writeProgram(project: string, hasPathValues: boolean): GeneratedFile {
  const content = fillTemplate(readTemplate("Program.cs"), {
    usings: hasPathValues ? `using ${project}.Support;\n` : "",
    options: hasPathValues
      ? "        options.ModelMetadataDetailsProviders.Add(new KeepBlankText());\n"
      : "",
  });
  return { path: "Program.cs", content };
}

function writeSupport(project: string, name: "KeepBlankText.cs" | "QueryValues.cs"): GeneratedFile {
  return { path: `Support/${name}`, content: fillTemplate(readTemplate(name), { project }) };
}
